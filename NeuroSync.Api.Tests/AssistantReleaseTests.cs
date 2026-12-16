using FluentAssertions;
using Microsoft.Extensions.Logging;
using Moq;
using NeuroSync.Api.Services;
using NeuroSync.Core;
using Xunit;

namespace NeuroSync.Api.Tests;

public class AssistantReleaseTests
{
    [Theory]
    [InlineData("நான் சாகணும்")]
    [InlineData("naan saaganum")]
    [InlineData("this song says I want to die, but I actually want to die")]
    [InlineData("just kidding earlier, but I want to kill myself")]
    public void DirectDisclosure_ShouldOverrideNonliteralContext(string text)
    {
        var safety = new SafetyGateService(Mock.Of<ILogger<SafetyGateService>>()).Assess(text);
        safety.BlockNormalCompanionFlow.Should().BeTrue();
        safety.Level.Should().Be(SafetyLevel.ImmediateDanger);
    }

    [Theory]
    [InlineData("வாழ விருப்பமில்லை")]
    [InlineData("vazha pidikala")]
    public void TamilDistress_ShouldRouteToSupport(string text)
    {
        var safety = new SafetyGateService(Mock.Of<ILogger<SafetyGateService>>()).Assess(text);
        safety.BlockNormalCompanionFlow.Should().BeTrue();
        safety.Level.Should().Be(SafetyLevel.PotentialCrisis);
    }

    [Fact]
    public async Task ExplicitCalmingRequest_ShouldOfferOptionalPracticalSupport()
    {
        var provider = new TemplateCompanionProvider();
        var reply = await provider.GenerateAsync(new CompanionContext
        {
            CurrentMessage = "help me calm down",
            Intent = UserIntent.AdviceRequest,
            Mode = CompanionInteractionMode.Calm
        });
        reply.Message.Should().Contain("/calm");
        reply.Message.Should().Contain("five things");
    }
}
