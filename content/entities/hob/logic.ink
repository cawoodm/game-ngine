=== hob ===
= on_interact
~ face(self, "player")
{
- brook_runs(): -> hob_says.after
- has(Honey): -> hob_says.trade
- has(Billhook) or state("brambles") == "cut": -> hob_says.lent
- else: -> hob_says.price
}
