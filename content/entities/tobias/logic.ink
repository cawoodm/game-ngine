VAR tobias_paid = false

=== tobias ===
= on_near
{ not tobias_paid and state("lamp_inn") == "unlit":
    ~ bark(self, "Black as a boot out here.")
}
-> DONE

= on_interact
~ face(self, "player")
{
- tobias_paid: -> tobias_says.after
- state("lamp_inn") == "lit": -> tobias_says.grateful
- else: -> tobias_says.dark
}
