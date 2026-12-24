=== brandt_says ===
= curfew
Brandt: {Halt. Gate's shut while the ward is dark. Captain's orders.|Still dark. Still shut.}
+ [I need to get to the chapel]
    Brandt: And I need to see who I'm letting through. Light the street and we'll talk. {lamps_lit() > 0: That's {lamps_lit()} so far, by my count.}
+ [What do you know about Osric?]
    Brandt: He walked his round and didn't come back. Dark does that to people. I wrote it down.
- -> DONE

= open_gate
Brandt: Five lamps. I'd forgotten the place had colours.
Brandt: A deal's a deal. Go through. If you find anything a man might be hanged for, bring it to me and not to the river.
~ walk_to(self, "brandt_aside")
~ face(self, "right")
~ set_state("iron_gate", "open")
~ play("iron_gate", "open")
{ not has(LedgerPage):
    ~ objective = "Search the chapel yard"
}
-> DONE

= passed
Brandt: { has(LedgerPage): That page looks like trouble. A page isn't a body, though. Bring me something I can arrest. | Go on through. Mind the graves.}
-> DONE

= reckoning
Brandt: Osric came by on his own two feet. Told me a story about a cellar.
* [Hand over the ledger page]
    ~ drop(LedgerPage)
    Brandt reads it twice, slowly, with his lips.
    Brandt: Poppy and river water. Half the ward coughing, the other half robbed in the dark. Right.
    { silver_taken: -> purse }
    -> verdict
+ [Not yet]
    Brandt: Don't take all night. Men like that keep a bag packed.
    -> DONE

= purse
Brandt: And that's a heavy purse you're carrying, prentice. Is it something I should write down?
* [Put the silver on the table]
    ~ drop(Silver)
    Brandt: Good. I didn't see that either.
    -> verdict

= verdict
~ objective = ""
~ travel("bright-wood", "The lamps stay lit", "They took Vey over the bridge in irons before the rain stopped. Osric walks his round again, slower now, with you a few steps behind him. Five lamps, and enough good oil to last until spring. He counts them out loud, every night.")
-> DONE
