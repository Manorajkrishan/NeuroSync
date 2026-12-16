using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace NeuroSync.Api.Tests;

public class AssistantTaskEndpointTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> _factory;
    public AssistantTaskEndpointTests(WebApplicationFactory<Program> factory)
    {
        _factory = factory.WithWebHostBuilder(builder => builder.ConfigureAppConfiguration((_, config) =>
            config.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Auth:RequireAuthentication"] = "true",
                ["Auth:RequireApiKey"] = "false",
                ["Auth:Jwt:SigningKey"] = "test-signing-key-0123456789abcdef",
                ["Auth:Jwt:Issuer"] = "NeuroSync.Tests",
                ["Auth:Jwt:Audience"] = "NeuroSync.Tests",
                ["Beta:InviteOnly"] = "false",
                ["Database:Provider"] = "InMemory",
                ["Cors:AllowedOrigins:0"] = "http://localhost"
            })));
    }

    [Fact]
    public async Task SavedTasks_RequireAuthentication_AndEnforceOwnership()
    {
        using var first = _factory.CreateClient();
        using var second = _factory.CreateClient();
        using var anonymous = _factory.CreateClient();
        (await anonymous.GetAsync("/api/assistant/tasks")).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        await Register(first);
        await Register(second);
        var id = Guid.NewGuid();
        var route = "/api/assistant/tasks";
        var payload = new { id, title = "Finish application" };
        var created = await first.PostAsJsonAsync(route, payload);
        created.StatusCode.Should().Be(HttpStatusCode.OK, await created.Content.ReadAsStringAsync());
        (await first.PostAsJsonAsync(route, payload)).StatusCode.Should().Be(HttpStatusCode.OK);
        var own = await first.GetFromJsonAsync<JsonElement>(route);
        own.GetArrayLength().Should().Be(1);
        own[0].GetProperty("title").GetString().Should().Be(payload.title);
        var other = await second.GetFromJsonAsync<JsonElement>(route);
        other.GetArrayLength().Should().Be(0);
        (await second.PutAsJsonAsync(route + "/" + id, new { completed = true })).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await second.DeleteAsync(route + "/" + id)).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await first.PutAsJsonAsync(route + "/" + id, new { completed = true })).StatusCode.Should().Be(HttpStatusCode.OK);
        own = await first.GetFromJsonAsync<JsonElement>(route);
        own[0].GetProperty("completed").GetBoolean().Should().BeTrue();
        (await first.DeleteAsync(route + "/" + id)).StatusCode.Should().Be(HttpStatusCode.NoContent);
        own = await first.GetFromJsonAsync<JsonElement>(route);
        own.GetArrayLength().Should().Be(0);
    }

    private static async Task Register(HttpClient client)
    {
        var res = await client.PostAsJsonAsync("/api/auth/register", new
        {
            email = $"assistant.{Guid.NewGuid():N}@example.com", password = "Live-Beta-1a",
            displayName = "Assistant Tester", acceptWellbeingNotice = true, acknowledgeRetention = true
        });
        var body = await res.Content.ReadAsStringAsync();
        res.StatusCode.Should().Be(HttpStatusCode.OK, body);
        using var doc = JsonDocument.Parse(body);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", doc.RootElement.GetProperty("accessToken").GetString());
    }
}
