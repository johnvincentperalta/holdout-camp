# Camp life: 100 features

Mechanics live in `proto/extra.js`, effects in `proto/gfx.js`, models in `source/camplife.py`. Items 1-80 are checked by `proto/test_extra.js`; the effects and controls are checked in `proto/browser_test.py`.

## Survivor traits (20)

1. **Hardworking**: Works 15% faster
2. **Easygoing**: Works slower, stays in better spirits
3. **Swift**: Walks 15% faster
4. **Stocky**: Walks slower, shrugs off blows
5. **Big appetite**: Eats more, carries more
6. **Light eater**: Needs less food
7. **Rarely thirsty**: Needs less water
8. **Tireless**: Tires slowly
9. **Tough**: Takes 25% less damage
10. **Bookish**: Learns fast, bruises easily
11. **Iron stomach**: Seldom falls ill
12. **Sickly**: Catches things easily
13. **Quick study**: Gains skill 50% faster
14. **Steady aim**: Hits 25% harder
15. **Strong back**: Carries 4 more
16. **Green thumb**: Farms 30% faster
17. **Handy**: Builds and crafts 25% faster
18. **Sharp-eyed**: Gathers 25% faster
19. **Gentle hands**: Heals 50% faster
20. **Cheerful**: Stays in better spirits

## Camp events (16)

21. A fallen tree gives wood
22. A wrecked car gives metal and a part
23. A sack of food goes mouldy
24. A spring gives water
25. A still night rests everyone
26. A guitar lifts spirits
27. Two people fall out
28. A chill goes round
29. Mushrooms after rain
30. A building is damaged overnight
31. A first aid bag turns up
32. A bitter night tires everyone
33. A sweltering night parches everyone
34. A fox raids the pens unless a dog is there
35. A driver leaves fuel
36. The dead lose your trail and noise resets

## Buildings (20)

37. **Orchard**: Fruit each dawn in summer and autumn
38. **Mushroom logs**: A little food each dawn, except in drought
39. **Rabbit hutch**: Meat each dawn, drinks water
40. **Drying rack**: Less food spoils
41. **Cistern**: Catches a day of rain, stores 30 more
42. **Sand filter**: Clean water, even with bodies near the well
43. **Granary**: Stores 100 more
44. **Tool shed**: Gathering 10% faster
45. **Stonecutter**: Stone comes out 25% faster
46. **Handcart shed**: Everyone carries 3 more
47. **Sewing table**: Warm clothes: less tiring in the cold
48. **Bath house**: Less illness, better spirits
49. **Book shelter**: Skills grow 20% faster
50. **Shrine**: Grief fades, spirits lift
51. **Music stage**: A song every dawn
52. **Play yard**: Happy children
53. **Signal beacon**: Squads find their way home 20% sooner
54. **Armory**: Weapons hit 10% harder
55. **Bear traps**: Bites hard, breaks sooner
56. **Tar pit**: Holds the dead almost still

## Research (10)

57. **Crop rotation**: Fields recover their soil each dawn
58. **Preserving**: Much less food spoils
59. **First aid**: Treatment 50% faster
60. **Carpentry**: Building 20% faster
61. **Better packs**: Everyone carries 2 more
62. **Ballistics**: Weapons hit 15% harder
63. **Sanitation**: Illness is rarer
64. **Logistics**: Everyone walks 8% faster
65. **Masonry**: Walls are patched up every dawn
66. **Leadership**: Spirits stay higher

## Orders (8)

67. **Night curfew**: People without weapons sleep indoors all night.
68. **Long shifts**: Work 20% faster. Tiring, and nobody likes it.
69. **Ration water**: Thirst builds slower, spirits drop.
70. **Work quietly**: Half the noise, so smaller waves. Work is slower.
71. **Everyone fights**: Bare hands hit twice as hard. Work is slower.
72. **Quarantine**: The sick stay in bed until they recover.
73. **Feast days**: A meal each at dawn for high spirits.
74. **Night rota**: Fighters tire far less at night.

## Zombie kinds (6)

75. **Crawler**: Low, fast and fragile (day 4)
76. **Stalker**: Much faster after dark (day 6)
77. **Bloater**: Bursts on death, hurting and infecting people nearby (day 8)
78. **Brute**: Very tough, wrecks walls (day 9)
79. **Burner**: Sets wooden buildings alight (day 11)
80. **Howler**: Drives nearby dead to move faster (day 12)

## Effects (10)

81. **Dust**: under moving feet
82. **Sparks**: at workshops while someone works
83. **Steam**: from cook pots and bath houses
84. **Embers**: over fires
85. **Butterflies**: on fair spring and summer days
86. **Rain ripples**: on the ground
87. **Breath**: showing in the cold
88. **Glowing eyes**: on zombies at night
89. **Muzzle flashes**: when weapons fire
90. **Red screen edge**: when someone is hurt

## Controls (10)

91. **Undo**: takes back the last placement
92. **Go to the stores**: returns the camera home
93. **Find someone idle**: cycles through people with no job to do
94. **Find trouble**: jumps to fires, attackers, the hurt and damaged buildings
95. **5× speed**: faster time
96. **Double tap**: zooms in or out
97. **Hide the buttons**: clear view of the camp
98. **Show names**: over every survivor
99. **Show defence ranges**: for towers and turrets
100. **Pause at nightfall**: stops the game when the attack starts
