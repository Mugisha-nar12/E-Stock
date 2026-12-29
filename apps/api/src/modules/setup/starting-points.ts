import type { BusinessType, StartingPoint } from '@e-stock/contracts';

type Lists = Pick<StartingPoint, 'locations'> & {
  /** Each name with examples of what belongs in it. */
  categories: Record<string, string>;
};

const shop = { name: 'Main shop', code: 'SHOP-1', type: 'SHOP' } as const;
const storeroom = { name: 'Storeroom', code: 'STORE-1', type: 'WAREHOUSE' } as const;

const listsByType: Record<BusinessType, Lists> = {
  GROCERY: {
    categories: {
      'Grains and flour': 'Rice, maize flour, beans, pasta',
      'Cooking oil and spices': 'Oil, salt, sugar, spices',
      'Fruit and vegetables': 'Fresh produce',
      'Dairy and eggs': 'Milk, yoghurt, cheese, eggs',
      'Bread and snacks': 'Bread, biscuits, sweets',
      Drinks: 'Water, juice, soda, tea, coffee',
      'Baby products': 'Nappies, baby food',
      'Personal care': 'Soap, toothpaste, sanitary pads',
      Cleaning: 'Washing powder, bleach, brushes',
    },
    locations: [shop, storeroom],
  },
  BEVERAGES: {
    categories: {
      Beer: 'Bottles, cans and crates',
      'Wine and spirits': 'Wine, whisky, gin, vodka',
      'Soft drinks': 'Soda, energy drinks',
      Water: 'Still and sparkling water',
      'Juice and milk': 'Juice, milk, yoghurt drinks',
      'Empty bottles and crates': 'Returned bottles and crates',
    },
    locations: [
      { name: 'Main depot', code: 'DEPOT-1', type: 'WAREHOUSE' },
      { name: 'Sales point', code: 'SHOP-1', type: 'SHOP' },
    ],
  },
  PHARMACY: {
    categories: {
      'Prescription medicines': 'Sold only with a prescription',
      'Over-the-counter medicines': 'Pain relief, cough and cold',
      'Vitamins and supplements': 'Vitamins, minerals, tonics',
      'First aid': 'Bandages, plasters, antiseptics',
      'Medical devices': 'Thermometers, blood pressure monitors',
      'Mother and baby': 'Baby formula, nappies, pregnancy tests',
      'Personal care': 'Skin care, oral care, hygiene',
    },
    locations: [{ name: 'Main pharmacy', code: 'PHARM-1', type: 'SHOP' }, storeroom],
  },
  RESTAURANT: {
    categories: {
      'Meat and fish': 'Beef, chicken, goat, fish',
      'Fruit and vegetables': 'Fresh produce',
      'Dry food': 'Rice, flour, beans, pasta',
      'Dairy and eggs': 'Milk, cheese, butter, eggs',
      'Oil, sauces and spices': 'Cooking oil, tomato sauce, spices',
      Drinks: 'Water, soda, beer, coffee, tea',
      Packaging: 'Takeaway boxes, cups, napkins',
      Cleaning: 'Dish soap, bleach, gloves',
    },
    locations: [
      { name: 'Kitchen', code: 'KITCHEN-1', type: 'OTHER' },
      { name: 'Bar', code: 'BAR-1', type: 'OTHER' },
      storeroom,
    ],
  },
  CLOTHING: {
    categories: {
      'Men’s clothing': 'Shirts, trousers, suits',
      'Women’s clothing': 'Dresses, skirts, tops',
      'Children’s clothing': 'Clothes for babies and children',
      Shoes: 'Shoes, sandals, sneakers',
      'Bags and accessories': 'Bags, belts, hats, jewellery',
      Underwear: 'Underwear, socks, nightwear',
      Fabric: 'Cloth sold by the metre',
    },
    locations: [shop, storeroom],
  },
  COSMETICS: {
    categories: {
      'Skin care': 'Lotions, creams, sunscreen',
      'Hair care': 'Shampoo, oils, relaxers',
      'Hair extensions': 'Braids, wigs, weaves',
      Makeup: 'Lipstick, powder, foundation',
      Perfume: 'Perfume, body spray, deodorant',
      'Nail care': 'Polish, remover, tools',
      'Tools and equipment': 'Dryers, clippers, brushes',
    },
    locations: [shop, storeroom],
  },
  ELECTRONICS: {
    categories: {
      Phones: 'Smartphones and basic phones',
      'Phone accessories': 'Chargers, cases, screen protectors',
      Computers: 'Laptops, desktops, tablets',
      'Computer accessories': 'Mice, keyboards, storage',
      'TV and audio': 'Televisions, speakers, headphones',
      'Home appliances': 'Kettles, irons, fridges',
      'Cables and power': 'Cables, adapters, batteries, solar',
      'Spare parts': 'Screens, batteries and other repair parts',
    },
    locations: [shop, storeroom],
  },
  HARDWARE: {
    categories: {
      'Cement and building materials': 'Cement, bricks, sand',
      'Iron and steel': 'Bars, tubes, roofing sheets',
      Paint: 'Paint, varnish, brushes',
      Plumbing: 'Pipes, taps, fittings',
      Electrical: 'Cables, switches, bulbs',
      Tools: 'Hammers, drills, saws',
      'Nails and screws': 'Nails, screws, bolts, hinges',
      'Doors, windows and locks': 'Doors, glass, locks, handles',
      'Tiles and flooring': 'Tiles, grout, adhesives',
    },
    locations: [shop, { name: 'Materials yard', code: 'YARD-1', type: 'WAREHOUSE' }],
  },
  AGRICULTURE: {
    categories: {
      Seeds: 'Maize, beans, vegetable seeds',
      Fertilizer: 'NPK, urea, organic fertilizer',
      'Crop protection': 'Pesticides, herbicides, fungicides',
      'Animal feed': 'Feed for poultry, cattle and pigs',
      'Veterinary products': 'Medicines and vaccines for animals',
      'Farm tools': 'Hoes, sprayers, watering cans',
      'Harvested produce': 'Produce that you collect or resell',
    },
    locations: [shop, { name: 'Main warehouse', code: 'WH-1', type: 'WAREHOUSE' }],
  },
  STATIONERY: {
    categories: {
      'Pens and pencils': 'Pens, pencils, markers',
      'Notebooks and paper': 'Notebooks, copy paper, envelopes',
      Books: 'Textbooks, novels, children’s books',
      'Office supplies': 'Files, staplers, tape',
      'School supplies': 'Bags, geometry sets, calculators',
      'Printing supplies': 'Ink, toner, photo paper',
      'Art and craft': 'Paint, brushes, coloured paper',
    },
    locations: [shop, storeroom],
  },
  AUTO_PARTS: {
    categories: {
      'Engine parts': 'Filters, belts, spark plugs',
      'Brakes and suspension': 'Brake pads, discs, shock absorbers',
      'Tyres and wheels': 'Tyres, tubes, rims',
      'Oil and fluids': 'Engine oil, brake fluid, coolant',
      'Batteries and electrical': 'Batteries, bulbs, fuses',
      'Body parts': 'Mirrors, bumpers, lights',
      'Motorcycle parts': 'Chains, sprockets, helmets',
      'Tools and accessories': 'Jacks, mats, cleaning products',
    },
    locations: [shop, storeroom],
  },
  FURNITURE: {
    categories: {
      'Living room': 'Sofas, coffee tables, TV stands',
      Bedroom: 'Beds, wardrobes, bedside tables',
      Mattresses: 'Foam and spring mattresses',
      'Dining and kitchen': 'Tables, chairs, cupboards',
      'Office furniture': 'Desks, chairs, shelves',
      'Wood and boards': 'Timber, plywood, MDF',
      'Fittings and fabric': 'Hinges, handles, upholstery',
    },
    locations: [{ name: 'Showroom', code: 'SHOP-1', type: 'SHOP' }, storeroom],
  },
  OTHER: {
    categories: {
      'Goods for sale': 'Finished products that you sell',
      'Raw materials': 'What you use to make products',
      Packaging: 'Boxes, bags, labels',
      'Spare parts': 'Parts for repairs',
      Supplies: 'What your team uses and does not sell',
    },
    locations: [{ name: 'Main location', code: 'MAIN-1', type: 'OTHER' }],
  },
};

export function startingPointFor(businessType: BusinessType): StartingPoint {
  const { categories, locations } = listsByType[businessType];
  return {
    businessType,
    categories: Object.entries(categories).map(([name, description]) => ({ name, description })),
    locations,
  };
}

export const startingPoints: StartingPoint[] = (Object.keys(listsByType) as BusinessType[]).map(
  startingPointFor,
);
