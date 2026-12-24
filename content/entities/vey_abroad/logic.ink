=== vey_abroad ===
= on_start
{ vey_free:
    ~ show(self)
}
-> DONE

= on_interact
~ face(self, "player")
{
- brook_runs(): -> vey_abroad_says.after
- may_open: -> vey_abroad_says.waiting
- else: -> vey_abroad_says.host
}
