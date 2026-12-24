=== crake ===
= on_start
{ not vey_free:
    ~ show(self)
}
-> DONE

= on_interact
~ face(self, "player")
{
- brook_runs(): -> crake_says.after
- may_open: -> crake_says.waiting
- else: -> crake_says.keeper
}
