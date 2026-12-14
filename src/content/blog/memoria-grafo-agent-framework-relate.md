---
title: 'Tu agente necesita relaciones, no solo recuerdos'
line:
    - agents
    - dotnet
description: 'Ambystech.Relate.AgentFramework le da a un agente de Microsoft Agent Framework una memoria en grafo que vive en un solo archivo, sin servidor, usando Relate by Neo4j.'
pubDate: 'Dec 13 2026'
heroImage: '/blog/relate-graph-memory.png'
author: tavobarrientos
relatedPosts:
    - microsoft_agent_framework
    - multi-agent-model-routing-langchain
hidden: false
---

Antes de empezar, un saludo enorme a **Luis Beltrán** y a su iniciativa **#DiciembreDeAgentes2026**. Gracias, Luis, por la invitación y por armar un espacio donde la comunidad comparte lo que está construyendo con agentes. 

## El problema: la memoria plana no sabe quién depende de quién

La mayoría de los agentes que me encuentro en producción recuerdan de dos maneras: el historial del chat y un vector store lleno de fragmentos de texto. Y las dos funcionan bien... hasta que la pregunta cruza relaciones.

Haz la prueba y pregúntale a tu agente: *"Si se cae billing, ¿a qué equipos tengo que avisar?"*. La respuesta no está en ningún fragmento. Está en una cadena: checkout → depende de → billing → es propiedad de → Payments. Un vector store te devuelve el párrafo que más se parece a tu pregunta; un grafo te devuelve el camino.

Por eso hoy te quiero presentar **Ambystech.Relate.AgentFramework**, un paquete NuGet open source que le da a un agente de **Microsoft Agent Framework** una memoria en grafo. Vive en un solo archivo, no necesita servidor y usa **Relate by Neo4j** por debajo. Lo instalas con un `dotnet add package` y lo conectas con dos providers.

## Relate: un grafo que cabe en un archivo

Neo4j lanzó [Relate](https://relatedb.ai) el 11 de noviembre de 2026. Es una base de datos de grafos embebida, open source (Apache 2.0) y escrita en Rust. Piensa en SQLite: corre dentro de tu proceso, pero en lugar de SQL habla Cypher.

Hay tres cosas que, para mí, la hacen ideal como memoria de agentes:

- **Cero infraestructura.** Abres `:memory:` si quieres un grafo desechable, o un archivo `.rl` que persiste con write-ahead log. Nada de contenedores ni credenciales.
- **Cypher completo.** Rutas de longitud variable, `MERGE` e índices vectoriales con la cláusula `SEARCH`. Y los LLM ya saben escribir Cypher, lo cual ayuda bastante.
- **Pensada para agentes.** Trae límite de filas para no saturar el contexto, errores tipados y un modo de solo lectura.

Eso sí, también tiene sus límites: el grafo tiene que caber en RAM y solo hay un escritor por proceso. Es memoria por agente o por usuario, no un data warehouse.

## Los paquetes: Ambystech.Relate + Ambystech.Relate.AgentFramework

El adapter es una capa delgada sobre el cliente .NET que hicimos en Ambystech. Los dos paquetes salen juntos del mismo tag y siempre comparten número de versión (hoy, la 1.1.0).

| Paquete | Qué hace | Lo importante |
|---|---|---|
| [Ambystech.Relate](https://www.nuget.org/packages/Ambystech.Relate) | Cliente .NET para Relate sobre su C ABI v2 | API estilo driver de Neo4j (`RelateDatabase`, `RelateSession`, `ExecuteWrite` con reintentos), proveedor ADO.NET, binarios nativos incluidos para win-x64, linux-x64, linux-arm64, osx-x64 y osx-arm64; net8.0 y net10.0 con soporte AOT |
| [Ambystech.Relate.AgentFramework](https://www.nuget.org/packages/Ambystech.Relate.AgentFramework) | Memoria en grafo para Microsoft Agent Framework | `RelateGraphContextProvider` (recuperación con Cypher antes de cada llamada) y `RelateTextChatHistoryProvider` (historial persistente); solo depende de `Microsoft.Agents.AI.Abstractions` |

Neo4j también publica un cliente .NET oficial, `Relate.Net`. ¿Por qué usamos el nuestro? Porque su API de sesiones y su proveedor ADO.NET se sienten como el driver de Neo4j que muchos equipos .NET ya conocen, y porque el adapter nació junto con él.

## Arquitectura: tres formas de recordar, un solo archivo

El agente usa el mismo archivo `.rl` para tres tipos de memoria, y cada uno se conecta a un punto de extensión distinto de Agent Framework.

![Un ChatClientAgent de Microsoft Agent Framework conectado a RelateGraphContextProvider, RelateTextChatHistoryProvider y sus tools, todos sobre el mismo archivo service-catalog.rl de Relate](/blog/relate-agent-memory.svg)

| Memoria | Punto de extensión | Quién decide qué se recuerda |
|---|---|---|
| Conocimiento del dominio (servicios, equipos, dependencias) | `AIContextProviders` | Tu Cypher, en cada turno |
| Conversación | `ChatHistoryProvider` | El framework: replay de los últimos N turnos |
| Hechos que el usuario pide guardar | Tools (`AIFunctionFactory`) | El modelo, vía function calling |

Si te fijas en la primera fila, ahí está la diferencia con un RAG clásico: la recuperación es una consulta que **recorre relaciones**, no una búsqueda por similitud.

## Manos a la obra: un agente que conoce tu catálogo de servicios

Vamos a construir un agente que sabe qué equipo es dueño de cada servicio y de qué depende cada uno. El ejemplo completo está en [`examples/AgentFrameworkGraphRecall`](https://github.com/ambystechcom/Ambystech.Relate/tree/main/examples/AgentFrameworkGraphRecall), y solo necesitas el SDK de .NET 10.

### Paquetes

```bash
dotnet add package Ambystech.Relate.AgentFramework
dotnet add package Microsoft.Agents.AI
dotnet add package Microsoft.Extensions.AI.OpenAI
```

`Ambystech.Relate.AgentFramework` trae `Ambystech.Relate` como dependencia, así que el motor nativo llega solo. `ChatClientAgent` vive en `Microsoft.Agents.AI`, y el cliente de chat lo eliges tú.

### Abre el grafo y siembra datos

Empezamos con tres servicios: checkout es de Commerce y depende de billing (Payments) y de inventory (Fulfillment).

```csharp
using var database = RelateDatabase.Open("service-catalog.rl");

if (database.Run("MATCH (n) RETURN count(n)").Scalar<long>() == 0)
{
    database.Run("""
        CREATE (checkout:Service {name:'checkout', catalogId:'catalog/checkout'}),
               (billing:Service {name:'billing', catalogId:'catalog/billing'}),
               (inventory:Service {name:'inventory', catalogId:'catalog/inventory'}),
               (checkout)-[:OWNED_BY]->(:Team {name:'Commerce'}),
               (billing)-[:OWNED_BY]->(:Team {name:'Payments'}),
               (inventory)-[:OWNED_BY]->(:Team {name:'Fulfillment'}),
               (checkout)-[:DEPENDS_ON]->(billing),
               (checkout)-[:DEPENDS_ON]->(inventory)
        """);
}
```

### Escribe la consulta de recuperación

Esta es la pieza clave de todo el ejemplo. El proveedor enlaza el último mensaje del usuario a `$input` y el máximo de resultados a `$limit`. Cada fila tiene que devolver `text` y, si quieres que el modelo cite sus fuentes, también `source`.

```csharp
const string RecallQuery = """
    MATCH (s:Service)-[:OWNED_BY]->(team:Team)
    WHERE toLower($input) CONTAINS s.name
    OPTIONAL MATCH (s)-[:DEPENDS_ON]->(dep:Service)-[:OWNED_BY]->(owner:Team)
    RETURN team.name + ' owns ' + s.name +
        CASE WHEN dep IS NULL THEN ''
             ELSE '. ' + s.name + ' depends on ' + dep.name + ', owned by ' + owner.name
        END AS text, s.catalogId AS source
    ORDER BY text LIMIT $limit
    """;
```

Con un salto de `OWNED_BY` y otro de `DEPENDS_ON` respondemos "¿quién es dueño de checkout y de lo que hay detrás?" en una sola consulta. Eso no lo hace ningún embedding.

### Conecta el grafo al agente

```csharp
var graphContext = new RelateGraphContextProvider(database, new()
{
    Query = RecallQuery,
    MaxResults = 8,
});

var agent = new ChatClientAgent(chatClient, new ChatClientAgentOptions
{
    AIContextProviders = [graphContext],
    ChatHistoryProvider = new RelateTextChatHistoryProvider(database, "service-catalog-demo"),
    ChatOptions = new()
    {
        Instructions = """
            For service ownership and dependencies, use the catalog evidence and cite its IDs.
            If neither the conversation nor the catalog answers the question, say what is missing.
            """,
    },
});
```

Antes de cada llamada al modelo, el proveedor ejecuta tu Cypher y agrega los hechos como un mensaje. Respeta un presupuesto de caracteres (`MaxContextCharacters`, 4000 por defecto) y, si le pasas un `ILogger`, te avisa cuando tiene que descartar un hecho porque ya no cabe.

`RelateTextChatHistoryProvider`, por su parte, guarda cada intercambio en el mismo archivo y reproduce los últimos 12 turnos. Si reabres el archivo con el mismo ID de conversación, el agente retoma justo donde se quedó.

### Deja que el agente escriba en su memoria

Para los hechos que el usuario te pide recordar, expones tools que hacen `MERGE` en el grafo:

```csharp
public string Save(string topic, string fact) =>
    database.Run("""
        MERGE (m:SavedMemory {conversation: $conversationId, topic: $topic})
        SET m.fact = $fact
        RETURN m.fact
        """, new { conversationId, topic = topic.Trim().ToLowerInvariant(), fact = fact.Trim() })
    .Scalar<string>()!;

// registro en ChatOptions.Tools
AIFunctionFactory.Create(memory.Save, name: "save_memory",
    description: "When asked to remember a fact, save it under a short, specific topic. Reuse that topic when correcting the fact.");
```

Como el `MERGE` es por tema, cuando el usuario corrige algo el hecho se actualiza en lugar de duplicarse.

### Pruébalo

Primero sin modelo, para ver únicamente lo que devuelve el grafo:

```bash
dotnet run --project examples/AgentFrameworkGraphRecall -- --evidence-only "Who owns checkout and its downstream services?"
```

```text
Commerce owns checkout. checkout depends on billing, owned by Payments [catalog/checkout]
Commerce owns checkout. checkout depends on inventory, owned by Fulfillment [catalog/checkout]
```

Después, ya con el agente, en dos procesos separados. Así compruebas que la memoria sobrevive a un reinicio:

```bash
dotnet run --project examples/AgentFrameworkGraphRecall -- "Remember that my release codename is Juniper."
dotnet run --project examples/AgentFrameworkGraphRecall -- "What release codename did I give you?"
```

El ejemplo usa Ollama Cloud con `gemma4:31b` a través del cliente de OpenAI, pero puedes cambiar el `IChatClient` por Azure OpenAI o cualquier otro proveedor sin tocar nada de la memoria.

### Bonus: vector y grafo en la misma consulta

Si tu grafo tiene un índice vectorial, Relate te deja combinar similitud y recorrido en un solo Cypher: encuentras el hecho más parecido a la pregunta y de ahí caminas hasta su evidencia.

```csharp
var options = new RelateGraphContextOptions
{
    Query = """
        MATCH (f:Fact)
        SEARCH f IN (VECTOR INDEX fact_embedding FOR $q LIMIT 5) SCORE AS score
        MATCH (f)-[:FROM]->(e:Episode)
        RETURN f.text AS text, e.text AS source ORDER BY score DESC LIMIT $limit
        """,
    CreateParametersAsync = async (context, input, ct) =>
        new Dictionary<string, object?> { ["q"] = await embedAsync(input, ct) },
};
```

## La memoria también es susceptible a ataques

Todo lo que recuperas del grafo entra al prompt como un mensaje. Si alguien en quien no confías puede escribir en ese grafo (tickets, formularios, páginas scrapeadas), también puede plantar instrucciones que el modelo termine siguiendo. Algunas recomendaciones:

- **Devuelve solo campos confiables** en la consulta de recuperación, no nodos completos.
- **Separa tenants en Cypher.** En un grafo compartido, enlaza el ID del tenant desde un estado de sesión confiable en `CreateParametersAsync` y filtra antes del `LIMIT`. O mejor aún: un archivo `.rl` por usuario.
- **Las escrituras pasan por tools con nombre.** `set_service_owner` hace un `MERGE` parametrizado; el modelo nunca escribe Cypher libre contra la base.
- **Cuidado con las tools poderosas.** Un agente que lee texto no confiable no debería tener acceso a acciones destructivas sin revisión humana.

Y no olvides los límites de Relate: el grafo vive en RAM, hay un escritor por proceso y no hay multi-tenant de servidor. Para memoria de agente local o por usuario es ideal; para un grafo empresarial compartido, lo tuyo sigue siendo Neo4j o Aura, y Relate puede traerse un subgrafo con `relate pull`.

## Cierre

Un agente que solo recuerda texto te puede decir "qué se dijo". Uno que recuerda relaciones te puede decir "qué se rompe si esto falla" y "a quién le tengo que avisar". Con Relate, esa memoria es un archivo que viaja con tu agente, y con Agent Framework la conectas con dos providers.

Pruébalo, rompe cosas y cuéntame qué modelarías tú en un grafo:

- NuGet: [Ambystech.Relate.AgentFramework](https://www.nuget.org/packages/Ambystech.Relate.AgentFramework)
- Repo y ejemplos: [github.com/ambystechcom/Ambystech.Relate](https://github.com/ambystechcom/Ambystech.Relate)
- Relate: [relatedb.ai](https://relatedb.ai)
- Microsoft Agent Framework: [github.com/microsoft/agent-framework](https://github.com/microsoft/agent-framework)
