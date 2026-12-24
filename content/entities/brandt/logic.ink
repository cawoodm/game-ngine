=== brandt ===
= on_interact
~ face(self, "player")
{
- osric_free: -> brandt_says.reckoning
- state("iron_gate") == "open": -> brandt_says.passed
- lamps_lit() >= LAMPS: -> brandt_says.open_gate
- else: -> brandt_says.curfew
}
