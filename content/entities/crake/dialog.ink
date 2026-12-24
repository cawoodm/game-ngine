=== crake_says ===
= keeper
Crake: That's far enough. This is private water.
You know the voice. No, you know the shoulders. There was a barrow, and a cellar, and two men who went down with a load.
~ field_met = true
* [You worked for Vey]
    Crake: Everybody worked for Vey. Some of us knew it.
* [That water belongs to the mill]
    Crake: It belonged to whoever was paying me. He's in irons, and the poppies still want watering. Nobody told the poppies.
- Crake: I've a crop here and no master. Two more days and I can sell it, and be somebody else somewhere else. You open that board and I've got a wet field and winter coming.
* [Take tonight. Cut what you can carry]
    ~ crop_spared = true
    Crake: ...Why?
    You say that someone once left you a spare lantern.
    Crake: Right. Well. The handle sticks. You have to lift and swear.
* [I'm opening it]
    Crake: Then I'll not stop you. I've done enough stopping people for one lifetime. The handle sticks.
- ~ may_open = true
~ objective = "Open the dam"
-> DONE

= waiting
Crake: Lift and swear.
-> DONE

= after
Crake: {crop_spared:Fits in one sack, in the end. All that trouble.|Look at it go. I'd forgotten it was a brook.}
-> DONE
