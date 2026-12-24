=== cellar_door_says ===
= locked
{ pip_told:
    ~ play(self, "knock")
- else:
    ~ play(self, "thud")
}
A heavy hatch, and a new lock on it. {pip_told: You knock. Far below, something knocks back.|New locks are for old secrets.}
-> DONE

= unlock
~ play(self, "unlock")
~ drop(CellarKey)
The lock turns as if it had been waiting.
~ set_state(self, "open")
~ wait(0.6)
~ show("osric")
~ osric_free = true
~ walk_to("osric", "cellar_mouth")
~ face("osric", "player")
-> osric_says.free

= empty
Barrels, all the way back into the dark. Good oil, every one.
-> DONE
