// The state of the wood.

VAR mill_known = false      // Maud has explained about the brook
VAR hob_asked = false       // Hob has named his price
VAR field_met = false       // whoever keeps the poppies has had their say
VAR may_open = false        // and the player has decided to open the dam anyway
VAR crop_spared = false     // Crake was given time to cut his poppies

=== function brook_runs
~ return state("sluice") == "open"
