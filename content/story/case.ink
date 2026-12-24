// The state of the case. Anything more than one character cares about lives here.

CONST LAMPS = 5
VAR pip_told = false      // Pip has said what he saw
VAR osric_free = false
VAR vey_confessed = false
VAR vey_free = false      // the player took the silver and let Vey go

=== function lamps_lit
~ return count_state("street_lamp", "lit")
