=== tobias_says ===
= dark
Tobias: No trade since the lamp went. Folk won't walk to a door they can't see.
+ [Where is Osric?]
    Tobias: Ask the watch. I pour ale, I don't pour rumours. Not for free.
+ [I'll light your lamp]
    Tobias: Do that, and there's a loaf in it for you. It's the one at the corner, just here.
- -> DONE

= grateful
Tobias: Look at that. I can see my own sign. Here, a promise is a promise.
~ take(Bread)
~ tobias_paid = true
Tobias: And listen. The oil's been bad for months. Osric swore somebody was cutting it. Said he'd kept a page from the ledger to prove it.
* [Where is the page now?]
    Tobias: He said he'd leave it with the dead, where no thief looks twice. I thought that was the ale.
* [Who sells the ward its oil?]
    Tobias: Same man who sells it cough syrup. The apothecary, across the square.
- -> DONE

= after
Tobias: {osric_free: Alive! Then the next barrel's on me.|Go careful. A lantern shows you things. It shows you to things, too.}
-> DONE
