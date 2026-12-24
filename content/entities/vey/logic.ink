VAR silver_taken = false

=== vey ===
= on_interact
~ face(self, "player")
{
- osric_free and not silver_taken: -> vey_says.offer
- silver_taken: -> vey_says.bought
- vey_confessed: -> vey_says.waiting
- has(LedgerPage) and pip_told: -> vey_says.accused
- has(LedgerPage): -> vey_says.laughs
- else: -> vey_says.polite
}
