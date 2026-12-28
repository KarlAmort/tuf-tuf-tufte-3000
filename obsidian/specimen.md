+++
markdown = 3000.0
title = "Napoleon's march, in Obsidian"
lang = "en"
kicker = "specimen"
abstract = "Every element at work once, on the losses of the Grande Armée as Minard drew them in 1869."
+++

   Above all else show the data.
   — Edward Tufte, *The Visual Display of Quantitative Information*

IN JUNE 1812 the army crossed the Niemen with 422,000 men. (#>Minard's own figure. He joined *Oudinot's* corps to the main column to keep the drawing legible.) It reached Moscow in September with 100,000, and 10,000 came back. (#>Later counts differ, because stragglers returned for months.) The drawing gives six measures on one sheet. (->Size, two of place, direction, date and temperature.)

The losses
----------

Most of the men were gone **before the winter**, which the number of the living says better than any adjective.

| place    | advance |        retreat |
|----------|--------:|---------------:|
| **west** |         |                |
| Kowno    | 422 000 |         10 000 |
| Wilna    | 400 000 |          8 000 |
| ↳ Sixth of December, at −30 °R |         |                |
| **east** |         |                |
| Smolensk | 145 000 |         24 000 |
| Moscow   | 100 000 | 100 000 (Oct.) |

{.sortable}

```chart:line caption="Men still marching, by stage out and back"
{"x":"stage","y":"thousand men","series":[{"name":"advance","points":[[1,422],[2,400],[3,175],[4,145],[5,127],[6,100]]},{"name":"retreat","points":[[6,100],[7,55],[8,24],[9,20],[10,8],[11,10]]}]}
```

{.wide}

```chart:bar caption="Men at four places on the way out"
{"unit":" thousand","items":[{"name":"Kowno","value":422},{"name":"Wilna","value":400},{"name":"Smolensk","value":145},{"name":"Moscow","value":100}]}
```

The cold
--------

- The thermometer stood at zero until the middle of October. (#>Degrees Réaumur, of which one is 1¼ °C.)
- It fell to −21 at Smolensk.
- The river Berezina had *thawed* when they had to cross it.

```chart:slope caption="Two temperatures on the retreat"
{"columns":["9 Nov.","6 Dec."],"rows":[{"name":"air","values":[-9,-30]}]}
```

```ruby caption="Loss per stage"
march.each_cons(2).map { |before, after| before - after }
```

### Crossing the page

A scan keeps its page numbers [p. 12] where the sentence crosses them, and `code` stays on the grid.

```mermaid
flowchart LR
   Kowno --> Wilna --> Smolensk --> Moscow
```

$$\text{survivors}=\frac{10000}{422000}$$

---

After Charles Joseph Minard, *Carte figurative*, 1869.

Films and posts
---------------

```youtube:YslQ2625TR4 caption="iPhone Resolution by Edward Tufte, Edward Tufte"
@@@@@@@@%@@@@%%%%@@%%%%%%@@@@%%%%%%@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@
@@@@@@@@%%%*#***%#@@#***%@@@@@@@##%%@@@@@@%###**##%@#*##@@@@@@@@#%@@@@@@
@@@@@@@@%%@%%%%%#*%%#*#%#%#**%%%@@%%@@@@@@%##%#%%#**##%%%**#%@@@@@@@@@@@
@@@@@@@@%%@%++++++++===--=====++#%%%@@@@@@@%%#%@%++#**%@%######%%@@@@@@@
@@@@@@@@%%@%++++++++======++++++*%%%@@@@@%%**###%+*###@@%#%%#%%%@@@@@@@@
@@@@@@@@%%@%********+==++---=:-=*%%%@@@@@@%**#%@%+#%##@@%####%@@@@@@@@@@
@@@@@@@@%%@%=---+***++=+*+=.:=-+*%%%@@@@@@%***#@%+*###@@#***#**%@@@@@@@@
@@@@@@@@%%@%+++++++**+++*+=++++**%%%@@@@@%%***#%%%%##*%%#*******#%%@@@@@
@@@@@@@@%%%%=======+++-+++=-=+++*%%%@@@@@%*.            .  ..   .=%@@@@@
@@@@@@@@%%@%+=====+**=:+**==-+++*%%%@@@@@%*.          .. ..  .  .=%%@@@@
@@@@@@@@%%@%++********+***+++****%%%@@@@@%*.     .:...   ....::..=%@@@@@
@@@@@@@@%%@%++=++****+-+**==++++*%%%@@@@@%#-. .::..   ..  ....:::+%@@@@@
@@@@@@@@%%%%+=====+**=:+**=-=+++*%%%@@@@@%*-:....         .:::.::=%@@@@@
@@@@@@@@%%%%++=+++***+++**===+++*%%%@@@@@%*:...::...     .::.....=%@@@@@
@@@@@@@@%%@%+++++*********+++****%%%@@@@@%*::--=-:..............:+%@@@@@
@@@@@@@@%%%%=====*****+***==+*++*%%%@@@@@%*::--:::----:--::... ..=%@@@@@
@@@@@@@@%%%%=-+**===++++++=+**+=+%%%@@@@@%*::::--==--::::......:-*%@@@@@
@@@@@@@@@%@@@@@@%%%%%%%%%%%%%@@@@@%%@@@@@%#-:::--::-::--::::.::--+%@@@@@
@@@@@@@@%%@@@@@@@@@@@@@@@@@@@@@@@@%@@@@@@%%****************+++***#@@@@@@
@@@@@@@@@%@@@@@@@@@@@%@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@
```

```tiktok:7665075736742530317 caption="Something big just landed on TikTok., nasa, 21 July 2026"
%%%%%%%%%########**+==-::::....::::.
%%%%%%%%%######****+=--:-::....:---:
%%%%@@%%%#######***+=---:-==-.:-----
%%%%%%%%%#######***+=--::::...:-----
%%%%%%%%%%#######*++==-::.....-----:
@@@%%%%%@@%####***+=--::::...:=++=-:
@%%%%%%%@@@%####**+=--::...::-====-:
@%%@%%%%@@@@@%%###*==---:-----==---:
%%%%%@@@@@@@@%%%%%#*++========--::::
%%%%%%@@@@@@@@@%%@@%#++========---::
@@@@%%%@@@@@@@@@%%##*++=+======---::
%@@@@@@@@@@@@@@@@%%#**+=++=====----:
%%%%%%%@@@@@@@@@%%##**+=++====----:.
%%%%%%%%%%@@@@@@%%##**+=======----:-
%%%%%%%%%%@@%@@@@%##*+**+===----:.:-
%%%%#%%%%%%%%%%%%%##**+====-===::.::
%%%#####%%@@@@%%%##*++===-=+=--:::::
%%%###*#%%@%%#*#%%%%###+-=+=======-:
%%%#**#%%%%@@%#*#%###+++=++++**#**=.
%%#*****#%%@@%#*%%%%#****+++#%%#*+-.
###++**==*%%%%#*#%%%#****+=+###*+=:.
##+**+++==*%@%#*#%%%#+*+=+**#*==+=-:
#+=+=--=-:-#%##*#%%##******#*--==--=
*++=-. ....=*##**+=**+==++**-:--:. .
=+=-.      .=**+++**+**++:=::=-....:
=-:..       .-+===+*++++-::..-=++*#*
#*=:.     ....:--=++=++==:.-+*%@%%%#
+:...          .:-===+++*%%%%%%%###%
=--.           .:==+**+=*#%%%##%##%#
%*+***++=--:.:-==-::--:+##%%#+=--.
#*######*****+++*+++***+----===-:
#%############**##***#*++***+-::.  .
```

The words of a post are in the note. The embed is only in the view.

   just setting up my twttr
   — jack, 21 March 2006, https://twitter.com/jack/status/20

Places
------

An address becomes a map in letters: `~` water, `^` woods, `"` grass, `.` parks, `#` houses, `:` rails, `@` the place itself.

```geo:52.52151,13.41238?z=16 caption="Alexanderplatz 1, Berlin"
    ###   #\\\\\ # # /#  ##   ####///// ###    ##      #  ######
### # #  #   ##\\-------     #  -//// " Keibelstraße ##  #####   #   # /
  ####  #     #  #-/---- Memhardstraße \      ###   ##  #  ##  ##  ##//
## # # ##  #### ##  ####     /////  \\\"\\\  "  ####  ## ##      ###////
       ### #   ##  ########//////      \\\\\\  "   #### ##        //////
::::::::    ## #  # ##### /////   ###  #  \\\\\\ "    ###    ### /////
     #::::::     ## # # ////  #  #########  \\ Alexanderstraße  /////  #
#  Rochstraße :   ##  //// #### ###########    \\\\\\     ####/////   #
     #####    ::::  /////########### ##### Bernhard-Weiß-Straße //   ##
"   ##### Karl-Liebknecht-Straße ###    ##########  \\\\\\  // //  ##
  "   #######  ////::::#    ########      #######      \\\\// // "  ####
 "  "  #### ///// ## : Brunnen der Völkerfreundschaft    \/\//\ "  "
"    #### /////###  ## ::::##                     ####  // //\\\\\\\
  ###   ///// ### #  #   ::::##   ##             ##### // /     ----\\-"
###  /////   " Panoramastraße :#    @            #### / // #        ----
#  ///// "  "##"   ###       ::::#                ##// // ## #    "    -
/////   "  "### #   ####    #  ::::     #          // /    ##    ###   "
/// "  "  "  ###  ##  #  ######  ::::   ######### ////\   #####      #
/  ######"  "##### #      #####    ::::   ####  // //\\\  #### "     "
  "  "  "~ ~  #######  "   #      Dircksenstraße ///  \\\           "  #
 "  "  "  " ~   "  ## "         ####   ::: ///////   Jacobystraße  "  #
"  "  "  "  "  "  "  "      ##      ###  :::////#####   #\\\   "##   #
  "  "  "  "  "  "        ###### #####/////:::  ########## \\\"  "
 "  "  "  "  "  "      ##########  //////// #:::  ######### \\\ ##
"  "  "  "  "       ########### Grunerstraße ##::  ##########\\\  " #"
\ "  "  "         #############////    ###   ###::  ##########\\\"  "
\\| "  " Rathausstraße #####////  "  "   #### ###::  ##########\\\ ###
" \\\        ###   ######/////      "  " ####   ##::  ## © OpenStreetMap
```
