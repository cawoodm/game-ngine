=== pip ===
= on_near
{ not pip_told:
    ~ bark(self, "{Psst. Lantern.|You again.}")
}
-> DONE

= on_interact
~ face(self, "player")
{
- pip_told: -> pip_says.done
- has(Bread): -> pip_says.fed
- else: -> pip_says.hungry
}
