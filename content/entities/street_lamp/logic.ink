// One script serves every lamp on the map: `self` says which one was touched.
=== street_lamp ===
= on_interact
{ state(self) == "lit":
    -> street_lamp_says.burning
}
~ set_state(self, "lit")
~ play(self, "light")
{ lamps_lit():
- 1: -> street_lamp_says.first
- LAMPS: -> street_lamp_says.last
- else: -> street_lamp_says.next
}
