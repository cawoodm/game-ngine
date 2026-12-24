=== brambles ===
= on_interact
{
- state(self) == "cut": -> DONE
- has(Billhook):
    ~ set_state(self, "cut")
    ~ play(self, "cut")
    The hook does know its business. There is a path under there after all.
    ~ objective = "Follow the path up to the brook"
    -> DONE
- else:
    Thick as a wall, and it bites. {hob_asked:You need that hook.|Somebody must keep a blade for this sort of thing.}
    -> DONE
}
