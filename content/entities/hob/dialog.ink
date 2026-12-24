=== hob_says ===
= price
Hob: {Don't stand there, you're in the smoke. Actually, stay in it. Keeps the flies off.|No honey, no hook.}
+ [I need to borrow your hook]
    Hob: And I need something on my bread that isn't charcoal. There's three hives past Maud's bridge, down where the sun gets in. Bring me a comb and the hook is yours till you've done with it.
    ~ hob_asked = true
    ~ objective = "Get honey for Hob from the hives beyond the bridge"
    + + [Won't the bees mind?]
        Hob: Bees mind everything. Except smoke. Makes them think about their homes. Get some damp moss smouldering, there's plenty on the old stump, up the path from here.
    + + [How hard can it be?]
        Hob: Ha!
+ [What is this place?]
    Hob: Fourteen days it burns, and I sit with it. Too much air and I've ash. Too little and I've wood. People are the same.
- -> DONE

= trade
You hand over the comb. Hob holds it up to the sun for some time before he remembers you.
~ drop(Honey)
Hob: That's summer, that is. Here. Mind the edge, and mind the hook on the end of the edge.
~ take(Billhook)
~ objective = "{mill_known:Cut a way through the brambles and follow the brook|Find the oil mill in the wood}"
-> DONE

= lent
Hob: It cuts away from you. In theory.
-> DONE

= after
Hob: I heard that go by. Whole brook, all at once, like a door opening. Keep the hook. I've got the good one under the bed.
-> DONE
