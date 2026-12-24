=== agnes ===
= on_interact
~ face(self, "player")
{
- osric_free: -> agnes_says.thanks
- has(LedgerPage): -> agnes_says.page
- else: -> agnes_says.vigil
}
