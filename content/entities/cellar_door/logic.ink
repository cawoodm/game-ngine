=== cellar_door ===
= on_interact
{
- state(self) == "open": -> cellar_door_says.empty
- has(CellarKey): -> cellar_door_says.unlock
- else: -> cellar_door_says.locked
}
