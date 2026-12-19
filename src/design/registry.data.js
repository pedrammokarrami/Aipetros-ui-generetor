// Seeded design profiles for the universal design engine.
// Only non-gaming design samples live here; gaming content is supplied by API
// providers and is not stored in this repository.
export const REGISTERED_PROFILES = [
  {
    app: {
      id: 'coastline',
      name: 'Coastline',
      category: 'travel-planning',
      purpose: 'Plan a slower coastal journey around small stops, weather and an unhurried daily itinerary.',
      audience: 'Travellers who prefer local trains, walkable towns and flexible days by the sea.',
      features: ['Destination shortlist', 'Day-by-day itinerary checklist', 'Station-to-harbour notes'],
    },
    design: {
      brand: 'COASTLINE',
      theme: {
        mode: 'light',
        colors: { bg: '#f9f2e7', surface: '#fffaf2', ink: '#17333c', muted: '#647273', accent: '#e86b48', accentInk: '#fff8ef', line: '#d9cbbc' },
        type: { display: 'editorial', body: 'geometric' },
      },
      imagery: {
        id: 'coast',
        alt: 'Stylised illustration of a Mediterranean cove at golden hour',
        label: 'Costa Brava, 6 nights',
        credit: 'Original illustration for this preview',
      },
      navigation: {
        style: 'rail',
        items: [
          { id: 'places', label: 'Places' },
          { id: 'itinerary', label: 'Itinerary' },
        ],
      },
      motion: { preset: 'drift', duration: 0.55, stagger: 0.08 },
      composition: {
        layout: 'magazine',
        sections: [
          {
            id: 'briefing',
            component: 'Hero',
            width: 'full',
            props: {
              variant: 'split',
              eyebrow: 'SLOW TRAVEL / VOL. 04',
              title: 'Take the coast road.',
              subtitle: 'Six days along small coves, tiled kitchens and single-track rail. Choose a stop, then shape the day around the weather.',
              actions: [{ label: 'Choose a stop', target: 'places' }, { label: 'Open itinerary', target: 'itinerary' }],
              facts: [
                { label: 'ROUTE', value: '6 days / 5 stops' },
                { label: 'BEST TIME', value: 'May – June' },
                { label: 'GETTING AROUND', value: 'Train + ferry' },
              ],
            },
          },
          {
            id: 'places',
            component: 'Collection',
            width: 'two-thirds',
            props: {
              title: 'Four places to slow down',
              intro: 'A sample shortlist for an illustrative route. Select a stop for a note on the pace of the day; this is not live booking or timetable data.',
              view: 'cards',
              items: [
                {
                  id: 'cadaques',
                  title: 'Cadaqués',
                  meta: '2 nights · Costa Brava',
                  description: 'Whitewashed lanes, a small fishing harbour and long lunches by the water. Use late afternoon for the coastal path and keep the evening free for the old town.',
                  tags: ['Harbour', 'Slow mornings'],
                  facts: [{ label: 'Stay', value: 'Small guesthouse near the bay' }, { label: 'Don’t miss', value: 'A swim before the market opens' }],
                },
                {
                  id: 'collioure',
                  title: 'Collioure',
                  meta: '1 night · French Catalonia',
                  description: 'A compact artists’ town with a pebbled beach, a hilltop fort and a railway station that makes the crossing easy. Plan the day around the harbour, not a checklist of sights.',
                  tags: ['Rail', 'Art history'],
                  facts: [{ label: 'Arrive by', value: 'Regional train along the coast' }, { label: 'Don’t miss', value: 'The shaded lane up to the fort' }],
                },
                {
                  id: 'calella',
                  title: 'Calella de Palafrugell',
                  meta: '2 nights · Pine-backed coves',
                  description: 'A cluster of small beaches and family-run kitchens. Pick one cove for the morning, then walk the path to the next for a late swim and an early dinner.',
                  tags: ['Coves', 'Walking'],
                  facts: [{ label: 'Best hour', value: 'Before ten or after five' }, { label: 'Don’t miss', value: 'The path between the coves' }],
                },
                {
                  id: 'tossa',
                  title: 'Tossa de Mar',
                  meta: '1 night · Walled old town',
                  description: 'A walled old town above a broad beach, with a cliff walk and enough restaurants for a relaxed final night. Stay inside the walls if you want the morning to feel quiet.',
                  tags: ['Old town', 'Cliff walk'],
                  facts: [{ label: 'Stay', value: 'A room inside the old town' }, { label: 'Don’t miss', value: 'The view from the castle path' }],
                },
              ],
            },
          },
          {
            id: 'itinerary',
            component: 'Planner',
            width: 'third',
            props: {
              title: 'A slower day',
              caption: 'A sample rhythm for a coastal stop, not a booked schedule. Tick items as you plan.',
              items: [
                { id: 'coffee', label: 'Coffee on the balcony', detail: 'Let the town wake up around you. Leave the first hour unscheduled.', duration: '30 min', done: true },
                { id: 'market', label: 'Market before the beach', detail: 'Pick up fruit, bread and something for the train. Carry a small bag rather than a full picnic.', duration: '45 min', done: true },
                { id: 'walk', label: 'Coastal path', detail: 'Walk one bay and back, with time to swim where the path meets the water.', duration: '2 hrs' },
                { id: 'train', label: 'Golden-hour train', detail: 'Take the local line one stop away and return as the light drops.', duration: '1 hr 20' },
                { id: 'dinner', label: 'Dinner near the harbour', detail: 'Choose a short menu and sit outside if the evening is dry.', duration: '90 min' },
              ],
            },
          },
        ],
      },
    },
  },

  {
    app: {
      id: 'ledger',
      name: 'Ledger',
      category: 'personal-finance',
      purpose: 'Give a calm, legible overview of income, spending, savings and account balances.',
      audience: 'People who want a clear monthly money check-in without a dense trading screen.',
      features: ['Monthly sample snapshot', 'Switchable spending chart', 'Account breakdown'],
    },
    design: {
      brand: 'LEDGER',
      theme: {
        mode: 'dark',
        colors: { bg: '#101614', surface: '#19231e', ink: '#f1efe5', muted: '#a4b1a7', accent: '#e2d5a0', accentInk: '#1c241e', line: '#35473c' },
        type: { display: 'mono', body: 'geometric' },
      },
      imagery: {
        id: 'ledger',
        alt: 'Editorial illustration of a ledger with rising columns and coin stacks',
        label: 'Monthly review',
        credit: 'Original illustration for this preview',
      },
      navigation: {
        style: 'tabs',
        items: [
          { id: 'briefing', label: 'Overview' },
          { id: 'spending', label: 'Spending' },
          { id: 'accounts', label: 'Accounts' },
        ],
      },
      motion: { preset: 'march', duration: 0.45, stagger: 0.06 },
      composition: {
        layout: 'stage',
        sections: [
          {
            id: 'briefing',
            component: 'Hero',
            width: 'full',
            props: {
              variant: 'minimal',
              eyebrow: 'LEDGER / SAMPLE SNAPSHOT',
              title: 'Money, in plain view.',
              subtitle: 'A focused place to see what came in, what went out and what stayed. This preview uses illustrative sample data, not your accounts or financial advice.',
              actions: [{ label: 'See spending', target: 'spending' }, { label: 'View accounts', target: 'accounts' }],
              facts: [
                { label: 'SAMPLE NET WORTH', value: '£24,860' },
                { label: 'SAVINGS RATE', value: '41%' },
              ],
            },
          },
          {
            id: 'month',
            component: 'StatBoard',
            width: 'full',
            props: {
              title: 'This month at a glance',
              caption: 'Illustrative sample figures — not real balances or financial advice.',
              items: [
                { label: 'Income', value: '£4,200', note: 'Sample salary and freelance' },
                { label: 'Spending', value: '£2,480', note: 'All sample categories' },
                { label: 'Saved', value: '£1,720', note: '41% of sample income' },
                { label: 'Emergency fund', value: '£7,800', note: 'Sample buffer' },
              ],
            },
          },
          {
            id: 'spending',
            component: 'Chart',
            width: 'two-thirds',
            props: {
              title: 'Where the money goes',
              caption: 'Switch months and select a category. Sample spending data, not advice.',
              unit: '£',
              views: [
                {
                  label: 'This month',
                  points: [
                    { label: 'Home', value: 860 }, { label: 'Food', value: 420 }, { label: 'Transport', value: 240 },
                    { label: 'Bills', value: 380 }, { label: 'Play', value: 300 }, { label: 'Other', value: 280 },
                  ],
                },
                {
                  label: 'Last month',
                  points: [
                    { label: 'Home', value: 860 }, { label: 'Food', value: 390 }, { label: 'Transport', value: 260 },
                    { label: 'Bills', value: 380 }, { label: 'Play', value: 220 }, { label: 'Other', value: 250 },
                  ],
                },
                {
                  label: 'Average',
                  points: [
                    { label: 'Home', value: 850 }, { label: 'Food', value: 400 }, { label: 'Transport', value: 230 },
                    { label: 'Bills', value: 380 }, { label: 'Play', value: 260 }, { label: 'Other', value: 250 },
                  ],
                },
              ],
            },
          },
          {
            id: 'accounts',
            component: 'Collection',
            width: 'third',
            props: {
              title: 'Where the money sits',
              intro: 'A sample view of account balances. Select an account for a short note.',
              view: 'list',
              items: [
                {
                  id: 'current',
                  title: 'Everyday current',
                  meta: '£3,240',
                  description: 'Sample operating balance for bills and day-to-day spending. Keeping one month of expenses separate makes the buffer easier to see.',
                  facts: [{ label: 'Monthly', value: '£2,480 sample spending' }, { label: 'Buffer', value: 'One month of essentials' }],
                },
                {
                  id: 'emergency',
                  title: 'Emergency fund',
                  meta: '£7,800',
                  description: 'Sample savings for unexpected costs. Keep it separate from spending and check the balance after big bills.',
                  facts: [{ label: 'Target', value: 'Six months of essentials' }, { label: 'Access', value: 'Separate from daily spending' }],
                },
                {
                  id: 'invest',
                  title: 'Long-term ISA',
                  meta: '£13,820',
                  description: 'Sample long-term balance. No investments are traded in this preview, and nothing here is a recommendation.',
                  facts: [{ label: 'Horizon', value: 'Five years or more' }, { label: 'Rule', value: 'Review once a month' }],
                },
              ],
            },
          },
        ],
      },
    },
  },

  {
    app: {
      id: 'savor',
      name: 'Savor',
      category: 'recipes',
      purpose: 'Help people choose a seasonal dish and follow a calm, readable method at the stove.',
      audience: 'Home cooks who want a small menu, clear ingredients and an unhurried method.',
      features: ['Selectable seasonal menu', 'Ingredient notes', 'Tickable cooking method'],
    },
    design: {
      brand: 'SAVOR',
      theme: {
        mode: 'light',
        colors: { bg: '#f6ecdf', surface: '#fff9f0', ink: '#3b2b23', muted: '#796355', accent: '#a63d2c', accentInk: '#fff8ec', line: '#dfcbbb' },
        type: { display: 'poster', body: 'humanist' },
      },
      imagery: {
        id: 'table',
        alt: 'Overhead illustration of a table with tomato toast, bread and olive oil',
        label: 'Late summer table',
        credit: 'Original illustration for this preview',
      },
      navigation: {
        style: 'dock',
        items: [
          { id: 'recipes', label: 'Menu' },
          { id: 'method', label: 'Method' },
        ],
      },
      motion: { preset: 'pop', duration: 0.45, stagger: 0.06 },
      composition: {
        layout: 'showcase',
        sections: [
          {
            id: 'briefing',
            component: 'Hero',
            width: 'full',
            props: {
              variant: 'poster',
              eyebrow: 'SAVOR / LATE SUMMER',
              title: 'Cook the season.',
              subtitle: 'Ripe tomatoes, bread on the counter and a little patience at the stove. A small menu for unhurried lunches and dinners outside.',
              actions: [{ label: 'Read the menu', target: 'recipes' }, { label: 'See the method', target: 'method' }],
              facts: [{ label: 'RECIPES', value: '3 sample dishes' }, { label: 'SEASON', value: 'Late summer' }],
            },
          },
          {
            id: 'recipes',
            component: 'Collection',
            width: 'half',
            props: {
              title: 'The menu',
              intro: 'Pick a dish to see its ingredients and a note from the kitchen. An illustrative menu, not a restaurant listing.',
              view: 'menu',
              items: [
                {
                  id: 'tomato-toast',
                  title: 'Tomato toast',
                  meta: '20 min · Vegetarian',
                  description: 'Salt the sliced tomatoes for ten minutes, then pile them onto grilled sourdough with their juices. Tear basil over the top just before serving.',
                  tags: ['Quick', 'Tomato'],
                  facts: [{ label: 'Ingredients', value: 'Ripe tomatoes · sourdough · basil · olive oil' }],
                },
                {
                  id: 'lemon-orzo',
                  title: 'Lemon & herb orzo',
                  meta: '25 min · Vegetarian',
                  description: 'Cook the orzo in stock until it is just tender, then beat in lemon, butter and parsley off the heat. Finish with black pepper and more lemon at the table.',
                  tags: ['One pot', 'Lemon'],
                  facts: [{ label: 'Ingredients', value: 'Orzo · lemon · parsley · stock · butter' }],
                },
                {
                  id: 'roast-apricots',
                  title: 'Roast apricots & cream',
                  meta: '30 min · Dessert',
                  description: 'Roast halved apricots with honey and vanilla until the edges catch. Serve warm with cold cream and a spoonful of the roasting juices.',
                  tags: ['Dessert', 'Stone fruit'],
                  facts: [{ label: 'Ingredients', value: 'Apricots · honey · vanilla · cream' }],
                },
              ],
            },
          },
          {
            id: 'method',
            component: 'Planner',
            width: 'half',
            props: {
              title: 'The tomato-toast method',
              caption: 'A sample method for the tomato toast. The menu selection above is independent in this preview.',
              items: [
                { id: 'tomatoes', label: 'Salt the tomatoes', detail: 'Slice the tomatoes, salt them and leave them in a colander for ten minutes. Do not skip this: the juices should run.', duration: '10 min', done: true },
                { id: 'toast', label: 'Toast the bread', detail: 'Toast sourdough until deeply golden, then rub one side with cut garlic if you like.', duration: '4 min' },
                { id: 'dress', label: 'Dress and rest', detail: 'Whisk olive oil with a few drops of vinegar and spoon it over the tomatoes. Let them sit for five minutes.', duration: '5 min' },
                { id: 'serve', label: 'Basil and serve', detail: 'Tear basil over the toast, spoon over the tomatoes and add a pinch of salt at the table.', duration: '2 min' },
              ],
            },
          },
        ],
      },
    },
  },

  {
    app: {
      id: 'tempo',
      name: 'Tempo',
      category: 'music',
      purpose: 'Present a slow-building mix with a readable tracklist and notes about its pace and mood.',
      audience: 'Listeners who want a focused late-evening mix and care about the order of the tracks.',
      features: ['Selectable tracklist', 'Mix notes', 'Tempo and timing overview'],
    },
    design: {
      brand: 'TEMPO',
      theme: {
        mode: 'dark',
        colors: { bg: '#131522', surface: '#1e2033', ink: '#f5f1ea', muted: '#b3b0ca', accent: '#ffb59e', accentInk: '#261e29', line: '#383c59' },
        type: { display: 'geometric', body: 'mono' },
      },
      imagery: {
        id: 'sound',
        alt: 'Stylised illustration of a vinyl record, tonearm and abstract waveform',
        label: 'Mix 07 / Late drive',
        credit: 'Original illustration for this preview',
      },
      navigation: {
        style: 'floating',
        items: [
          { id: 'tracks', label: 'Tracklist' },
          { id: 'notes', label: 'Mix notes' },
        ],
      },
      motion: { preset: 'reveal', duration: 0.55, stagger: 0.07 },
      composition: {
        layout: 'split',
        sections: [
          {
            id: 'briefing',
            component: 'Hero',
            width: 'full',
            props: {
              variant: 'stage',
              eyebrow: 'TEMPO / MIX 07',
              title: 'Late drive, slow lift.',
              subtitle: 'A forty-minute mix that starts below 100 BPM and opens up after the city thins out. Choose a track for its notes. This is a sample visual preview; no audio is streamed here.',
              actions: [{ label: 'Read the tracklist', target: 'tracks' }],
              facts: [
                { label: 'MIX', value: '07 · 42 min' },
                { label: 'TEMPO', value: '96–122 BPM' },
                { label: 'SETTING', value: 'Late drive' },
              ],
            },
          },
          {
            id: 'tracks',
            component: 'Collection',
            width: 'half',
            props: {
              title: 'The tracklist',
              intro: 'A sample selection. Select a track for its notes; this preview does not play audio.',
              view: 'tracks',
              items: [
                {
                  id: 'glass-harbour',
                  title: 'Glass Harbour',
                  meta: '04:12 · 98 BPM',
                  description: 'Soft kick drum, a closed hi-hat and a bass line that circles rather than climbs. The opening track stays out of the way.',
                  tags: ['Warm-up', 'Balearic'],
                  facts: [{ label: 'Feel', value: 'Sun on the water' }, { label: 'Entry', value: 'Low, patient percussion' }],
                },
                {
                  id: 'nocturne-9',
                  title: 'Nocturne 9',
                  meta: '05:08 · 104 BPM',
                  description: 'Dusty keys and a lazy snare move the mix forward without a sudden lift. Keep the opening and closing bars in the blend.',
                  tags: ['Dusty', 'Keys'],
                  facts: [{ label: 'Feel', value: 'Streetlights after rain' }, { label: 'Blend', value: 'One minute on either side' }],
                },
                {
                  id: 'eastbound',
                  title: 'Eastbound',
                  meta: '04:44 · 114 BPM',
                  description: 'A brighter chord change and a clipped vocal sample wake the mix up. The tempo starts to climb here.',
                  tags: ['Vocal sample', 'Lift'],
                  facts: [{ label: 'Feel', value: 'The road opening out' }, { label: 'Tempo', value: 'First clear lift' }],
                },
                {
                  id: 'first-light',
                  title: 'First Light',
                  meta: '05:21 · 122 BPM',
                  description: 'The fastest track in the selection, built on a loose break and a long, warm chord. Let the final bars ring before the mix settles.',
                  tags: ['Breakbeat', 'Peak'],
                  facts: [{ label: 'Feel', value: 'A window opening' }, { label: 'Close', value: 'Let the tail ring out' }],
                },
              ],
            },
          },
          {
            id: 'notes',
            component: 'StatBoard',
            width: 'half',
            props: {
              title: 'Mix notes',
              caption: 'Illustrative set notes. No audio is streamed in this preview.',
              items: [
                { label: 'Length', value: '42 min', note: 'Sample full mix' },
                { label: 'Tempo', value: '96 → 122', note: 'Gentle lift' },
                { label: 'Tracks', value: '4', note: 'Preview selection' },
                { label: 'Energy', value: 'Slow rise', note: 'No early peak' },
              ],
            },
          },
        ],
      },
    },
  },

  {
    app: {
      id: 'folio',
      name: 'Folio',
      category: 'reading',
      purpose: 'Keep a small shelf, weekly page plan and reading notes in one quiet reading room.',
      audience: 'Readers who like short daily sessions and a visible weekly page target.',
      features: ['Selectable bookshelf', 'Reading progress notes', 'Tickable weekly page plan'],
    },
    design: {
      brand: 'FOLIO',
      theme: {
        mode: 'light',
        colors: { bg: '#edf1e8', surface: '#faf7ee', ink: '#263c32', muted: '#63766b', accent: '#c05a3f', accentInk: '#fff8ee', line: '#cbd5c7' },
        type: { display: 'literary', body: 'humanist' },
      },
      imagery: {
        id: 'folio',
        alt: 'Illustration of a sunlit reading chair beside a stack of books and a leafy window',
        label: 'The reading room',
        credit: 'Original illustration for this preview',
      },
      navigation: {
        style: 'side',
        items: [
          { id: 'shelf', label: 'Shelf' },
          { id: 'plan', label: 'This week' },
        ],
      },
      motion: { preset: 'wipe', duration: 0.55, stagger: 0.07 },
      composition: {
        layout: 'columns',
        sections: [
          {
            id: 'briefing',
            component: 'Hero',
            width: 'full',
            props: {
              variant: 'editorial',
              eyebrow: 'FOLIO / READING ROOM',
              title: 'Read a little further.',
              subtitle: 'A quiet shelf, a weekly page plan and notes that stay close to the book. Sample library data illustrates the reading experience.',
              actions: [{ label: 'Open the shelf', target: 'shelf' }, { label: 'This week’s pages', target: 'plan' }],
              facts: [{ label: 'ON THE SHELF', value: '3 sample books' }, { label: 'THIS WEEK', value: '140 pages' }],
            },
          },
          {
            id: 'shelf',
            component: 'Collection',
            width: 'third',
            props: {
              title: 'The shelf',
              intro: 'Choose a book to see a note and its sample reading progress.',
              view: 'list',
              items: [
                {
                  id: 'overstory',
                  title: 'The Overstory',
                  meta: 'Novel · 62% read',
                  description: 'Interlocking lives and a shared concern for trees. Read it for the way separate stories begin to meet and change pace.',
                  tags: ['Fiction', 'Trees'],
                  facts: [{ label: 'Progress', value: '62% · page 312 of 502' }, { label: 'Next session', value: 'pp. 313–332' }],
                },
                {
                  id: 'lost',
                  title: 'A Field Guide to Getting Lost',
                  meta: 'Essays · 28% read',
                  description: 'Nine essays on uncertainty, attention and the places we find by not knowing exactly where we are going.',
                  tags: ['Essays', 'Attention'],
                  facts: [{ label: 'Progress', value: '28% · page 54 of 194' }, { label: 'Next session', value: 'pp. 55–74' }],
                },
                {
                  id: 'piranesi',
                  title: 'Piranesi',
                  meta: 'Novel · 14% read',
                  description: 'A quiet house of statues and tides, narrated by someone who keeps careful notes. Read slowly and notice what repeats.',
                  tags: ['Fiction', 'Mystery'],
                  facts: [{ label: 'Progress', value: '14% · page 36 of 264' }, { label: 'Next session', value: 'pp. 37–61' }],
                },
              ],
            },
          },
          {
            id: 'plan',
            component: 'Planner',
            width: 'two-thirds',
            props: {
              title: 'This week’s pages',
              caption: 'A sample reading plan. Tick a session when you finish it.',
              items: [
                { id: 'mon', label: 'Monday — before coffee', detail: 'Read twenty pages slowly. Mark one image or sentence to remember.', duration: '20 pp', done: true },
                { id: 'tue', label: 'Tuesday — lunch break', detail: 'Read twenty-five pages and write a line about what changed.', duration: '25 pp' },
                { id: 'wed', label: 'Wednesday — after dinner', detail: 'Read thirty pages. Stop at a natural scene break rather than a page target.', duration: '30 pp', done: true },
                { id: 'thu', label: 'Thursday — on the train', detail: 'Read thirty-five pages and keep a note of one question for the weekend.', duration: '35 pp' },
                { id: 'fri', label: 'Friday — recaps', detail: 'Read thirty pages and jot a line about what you want to revisit.', duration: '30 pp' },
              ],
            },
          },
        ],
      },
    },
  },
];
