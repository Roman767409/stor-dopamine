// Local photos of catalog products, by product title. The database is not involved: the API
// sends no slug and the ids differ in every database, so a product is recognized by its title in
// any UI language (the titles of backend/seed*.py, unique across the catalog). After a title is
// changed in the admin panel, change it here too, or the product gets its category icon back.
//
// Files: public/products/<category>/, authors and licences: docs/IMAGE_CREDITS.md.
// `position` (object-position) keeps the product in view when the photo is cropped to a square;
// the default is the center. Products without a suitable photo are left out on purpose.
const ACCESSORIES = '/products/accessories'

const PRODUCT_PHOTOS = [
  {
    src: `${ACCESSORIES}/acc-01-backpack-hardshell.jpg`,
    position: '50% 75%',
    titles: ['Laptop backpack', 'Plecak na laptopa', 'Рюкзак для ноутбука'],
  },
  {
    src: `${ACCESSORIES}/acc-03-backpack-white.jpg`,
    titles: ['Taluma Commute backpack', 'Plecak miejski Taluma Commute', 'Міський рюкзак Taluma Commute'],
  },
  {
    src: `${ACCESSORIES}/acc-13-backpack-turquoise.jpg`,
    position: '50% 76%',
    titles: ['Corvan Daypack 22 backpack', 'Plecak Corvan Daypack 22', 'Рюкзак Corvan Daypack 22'],
  },
  {
    src: `${ACCESSORIES}/acc-12-backpack-leather-red.jpg`,
    titles: ['Ellmar Heritage leather backpack', 'Skórzany plecak Ellmar Heritage', 'Шкіряний рюкзак Ellmar Heritage'],
  },
  {
    src: `${ACCESSORIES}/acc-11-sunglasses-square-brown.jpg`,
    titles: ['Solvira Classic sunglasses', 'Okulary przeciwsłoneczne Solvira Classic', 'Сонцезахисні окуляри Solvira Classic'],
  },
  {
    src: `${ACCESSORIES}/acc-17-sunglasses-rectangular-black.jpg`,
    position: '50% 100%',
    titles: ['Veltano Sport sunglasses', 'Okulary przeciwsłoneczne Veltano Sport', 'Сонцезахисні окуляри Veltano Sport'],
  },
  {
    src: `${ACCESSORIES}/acc-16-sunglasses-round.jpg`,
    titles: ['Ombrelis Pilot sunglasses', 'Okulary przeciwsłoneczne Ombrelis Pilot', 'Сонцезахисні окуляри Ombrelis Pilot'],
  },
  {
    src: `${ACCESSORIES}/acc-08-sunglasses-cat-eye.jpg`,
    position: '8% 50%',
    titles: ['Rivka Cat Eye sunglasses', 'Okulary przeciwsłoneczne Rivka Cat Eye', 'Сонцезахисні окуляри Rivka Cat Eye'],
  },
  {
    src: `${ACCESSORIES}/acc-14-umbrellas-colorful.jpg`,
    titles: ['Senvo Compact umbrella', 'Parasol Senvo Compact', 'Парасолька Senvo Compact'],
  },
  {
    src: `${ACCESSORIES}/acc-05-tote-bag-white.jpg`,
    titles: ['Nordelle tote bag', 'Torba shopper Nordelle', 'Сумка-шопер Nordelle'],
  },
  {
    src: `${ACCESSORIES}/acc-10-scarf-floral.jpg`,
    position: '50% 0%',
    titles: ['Rivka silk scarf', 'Jedwabna chusta Rivka', 'Шовкова хустка Rivka'],
  },
  {
    src: `${ACCESSORIES}/acc-09-gloves-leather-red.jpg`,
    position: '73% 50%',
    titles: ['Halvren Touch leather gloves', 'Skórzane rękawiczki Halvren Touch', 'Шкіряні рукавички Halvren Touch'],
  },
  {
    src: `${ACCESSORIES}/acc-18-laptop-sleeve-felt.jpg`,
    position: '50% 65%',
    titles: ['Kalvra 15 laptop sleeve', 'Etui na laptopa Kalvra 15', 'Чохол для ноутбука Kalvra 15'],
  },
  {
    src: `${ACCESSORIES}/acc-19-watch-steel-bracelet.jpg`,
    titles: ['Ostrel Classic wristwatch', 'Zegarek Ostrel Classic', 'Наручний годинник Ostrel Classic'],
  },
  {
    src: `${ACCESSORIES}/acc-20-travel-organizer-passport.jpg`,
    titles: ['Taluma travel organiser', 'Organizer podróżny Taluma', 'Дорожній органайзер Taluma'],
  },
  {
    src: `${ACCESSORIES}/acc-21-wallet-leather-brown.jpg`,
    position: '50% 30%',
    titles: ['Ellmar leather wallet', 'Skórzany portfel Ellmar', 'Шкіряний гаманець Ellmar'],
  },
  {
    src: `${ACCESSORIES}/acc-22-belt-leather-brown.jpg`,
    position: '75% 50%',
    titles: ['Halvren leather belt', 'Skórzany pasek Halvren', 'Шкіряний ремінь Halvren'],
  },
]

const photoByTitle = new Map(
  PRODUCT_PHOTOS.flatMap(({ src, position, titles }) => titles.map((title) => [title, { src, position }]))
)

// { src, position } or null
export function getProductPhoto(title) {
  return photoByTitle.get(title) ?? null
}
