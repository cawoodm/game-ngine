=== maud_says ===
= still
Maud: If you've come for oil, you've come to admire a wheel. It hasn't turned since the thaw.
+ [Osric sent me]
    Maud: Osric! Is he still counting out loud? Then I'm sorrier still.
+ [What's wrong with it?]
    Maud: Nothing at all. It's a very good wheel. It's the brook that's wrong.
- Maud: I've beech nuts to the rafters and no water to press them. The brook comes down to a dribble and I'm too old to go up and ask it why.
Maud: There's a path up through the trees, west of the meadow. Or there was. The brambles have had it. Hob the charcoal burner owns a hook, and I'm told he lends it, in the way that other people sell.
~ mill_known = true
{ has(Billhook):
    ~ objective = "Cut a way through the brambles and follow the brook"
- else:
    ~ objective = "{hob_asked:Get honey for Hob from the hives beyond the bridge|Ask Hob the charcoal burner for his hook}"
}
-> DONE

= waiting
Maud: Up through the brambles, and mind what you find. Water doesn't stop by itself.
-> DONE

= press
Maud: Listen to that! I'd forgotten it knocks on the third paddle.
She feeds the press as if it had never stopped. The first oil comes slowly, and it is the colour of the light in the leaves.
~ take(LampOil)
Maud: {vey_free:So that's where he'd got to. A tall man in a green coat came by in the thaw, admiring my brook.|Poppies! In my water! And there was I, blaming the weather.}
* { has(Silver) } [Pay her with Vey's silver]
    ~ drop(Silver)
    Maud: That's too much for one jar.
    You tell her it is for all the ones after it.
    -> home
* [What do I owe you?]
    Maud: Bring the jar back when it's empty. That's how it worked before, and nobody had to be hanged for it.
    -> home

= home
{
- vey_free:
    ~ finish("A debt paid in oil", "You told Osric everything, under the first lamp, with the jar between you. He was quiet for the length of a wick. Then he handed you the pole. Every month one of you walks out to the mill, and it is usually you, and you never mind.")
- crop_spared:
    ~ finish("The long light", "Five lamps, burning yellow and clean. In June a man with scratched hands came to the ward gate, asking if anyone needed barrels carried honestly. Osric looked at you, and you looked at the lamps, and somebody found him a coat.")
- else:
    ~ finish("The long light", "Five lamps, burning yellow and clean. Some nights they smell very faintly of beech leaves, and people slow down underneath them without knowing why. Osric knows why. He counts them all the same.")
}
-> DONE
