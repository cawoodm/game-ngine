=== sluice ===
= on_interact
{
- state(self) == "open": -> sluice_says.open
- may_open: -> sluice_says.lift
- field_met: -> sluice_says.not_yet
- vey_free: -> vey_abroad.on_interact
- else: -> crake.on_interact
}
