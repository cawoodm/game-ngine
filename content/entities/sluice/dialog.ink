=== sluice_says ===
= not_yet
New timber, and a board that slides. Behind it, the whole brook, waiting.
{vey_free: Vey|Crake} is watching you. You had better say what you mean to do.
-> DONE

= lift
The handle sticks. You lift, and say a word that Osric keeps for wet matches.
~ set_state("sluice", "open")
~ play("sluice", "open")
~ set_state("millpond", "low")
~ set_state("brook_upper", "running")
~ set_state("brook_lower", "running")
~ set_state("millwheel", "turning")
{ not crop_spared:
    ~ set_state("poppies_1", "flat")
    ~ set_state("poppies_2", "flat")
    ~ set_state("poppies_3", "flat")
}
~ wait(1.2)
The brook goes down through the trees in one long breath. {crop_spared:Behind you, Crake is already cutting.|The field goes with it.}
Far below, something wooden remembers what it is for.
~ objective = "Go back down to Maud at the mill"
-> DONE

= open
Nothing here now but water, minding its own business.
-> DONE
