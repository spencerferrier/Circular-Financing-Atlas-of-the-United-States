// The words: kinds of money, plain definitions, and the guided tour.

export const KIND = {
  own: { n: 'Ownership', d: 'Money paid for a share of a company or a campus.' },
  lend: { n: 'Loans and bonds', d: 'Borrowed money. The size is what lenders committed, not what has been drawn.' },
  rent: { n: 'Rent and contracts', d: 'What a tenant or a cloud customer has agreed to pay.' },
  back: { n: 'Guarantees', d: 'A promise to pay if someone else does not. Amounts are ceilings, not payments.' },
  chip: { n: 'Chip purchases', d: 'Money that goes back to the chipmaker.' }
};

// how a loop leg reads as a headline: payer, payee
const VERB = {
  equity: (a, b) => `${a} buys a share of ${b}`, stake: (a, b) => `${a} owns part of ${b}`, contract: (a, b) => `${a} agrees to buy computing from ${b}`,
  lease: (a, b) => `${a} pays rent to ${b}`, chips: (a, b) => `${a} buys chips from ${b}`, guarantee: (a, b) => `${a} stands behind ${b}`, loan: (a, b) => `${a} lends to ${b}`
};
const SPECIAL = {
  '2:openai:nvidia': 'OpenAI fills the campus with Nvidia chips', '5:amd:openai': 'AMD gives OpenAI the right to buy its shares for a cent', '6:nvidia:coreweave:contract': 'Nvidia agrees to buy what CoreWeave cannot sell',
  '8:nvidia:lambda:contract': 'Nvidia rents its own chips back from Lambda', '10:google:fluidstack': 'Google stands behind Fluidstack’s rent', '11:broadcom:big_sky_spv': 'Broadcom stands behind the lenders',
  '11:big_sky_spv:broadcom': 'The vehicles buy chips from Broadcom', '11:anthropic:big_sky_spv': 'Anthropic pays rent on the chips', '7:xai:xai_spv': 'xAI rents the chips from the vehicle',
  '7:xai_spv:nvidia': 'The vehicle buys chips from Nvidia', '7:nvidia:xai_spv': 'Nvidia also buys a share of the chip vehicle', '2:nvidia:sb_energy:guarantee': 'Nvidia guarantees part of the value of OpenAI’s leases',
  '10:anthropic:fluidstack': 'Anthropic pays for computing at Fluidstack’s sites', '3:openai:microsoft': 'OpenAI agrees to buy cloud computing from Microsoft'
};
export function legTitle(n, leg, name) {
  const k = `${n}:${leg.a}:${leg.b}`; return SPECIAL[`${k}:${leg.kind}`] || SPECIAL[k] || VERB[leg.kind](name(leg.a), name(leg.b));
}
// plain definitions, shown the first time a loop uses the kind
export const DEFINE = {
  equity: 'Equity is money paid for a share of ownership in a company.',
  stake: 'A stake is a share of ownership. It can be held without new money changing hands.',
  warrant: 'A warrant is a right to buy a company’s shares later at a set price, often given away to sweeten a deal.',
  contract: 'A compute commitment is a promise to buy a set amount of computing over several years.',
  lease: 'Rent on a long lease is what lenders look to when they decide how much to lend.',
  chips: 'This is the return leg: the money arrives back at the company that sells the chips.',
  guarantee: 'A guarantee is a promise to pay lenders or a landlord if the tenant does not. It is a ceiling, not a payment.',
  loan: 'Lenders sit outside the circle, but the contracts inside it are what they lend against.'
};

/** Tour stops. x holds the totals worked out from the data. */
export const tour = x => [
  { night: 1, view: 'home', num: `${x.loopSites} campuses`, h: 'This is what the loops are building', p: ['In circular financing, a company gives money to a customer, and the customer spends it buying the company’s own products. Each orange column is a campus tied to one of these loops. Height is megawatts, solid where it is running.'], note: `One more column, Hyperion in Louisiana, is a close relative and not a loop.` },
  { night: 1, loop: 1, num: '$30B out', h: 'It starts with a chip seller and an AI lab', p: ['Nvidia committed $30B to OpenAI. OpenAI agreed to pay Oracle about $300B over five years for computing, as reported. Oracle buys the chips from Nvidia, and the circle closes.'], note: 'The amounts are different kinds of money, so the atlas never adds them together.' },
  { night: 1, site: 'stargate-abilene-lancium-tx', num: '1.2 GW', h: 'Then it lands outside Abilene, Texas', p: ['JPMorgan lent $9.4B to build this campus, which Oracle leases to serve OpenAI. Oracle said in December that all eight buildings were delivered. The city and county gave up 85 percent of its property taxes for ten years.'] },
  { night: 1, loop: 2, num: 'Up to $105B', h: 'The chip seller guarantees the building', p: ['At PORTS-Pike in Ohio, Nvidia guarantees part of the value of OpenAI’s leases. The filing says the campus depends heavily on that promise. In return, the campus will use Nvidia chips almost exclusively.'], note: 'The $105B is the most Nvidia could owe. It is not money paid.' },
  { night: 1, loop: 7, num: '$20B', h: 'In Memphis, the chips have their own landlord', p: ['A separate company buys Nvidia’s chips with $20B of shares and debt, then rents them to xAI for five years. Nvidia also holds shares in that company and in xAI’s parent, SpaceX.'] },
  { night: 0, loop: 10, num: `${x.google} campuses`, h: 'Google and Anthropic do it with rent', p: ['Google owns part of Anthropic, and Anthropic runs on Google’s chips. At four campuses, Google also stands behind the lease payments, which helps the builders borrow.'] },
  { night: 0, site: 'stargate-jupiter-dona-ana-nm', num: '$18B', h: 'The debt can travel. The campus cannot', p: ['About 20 banks, several of them overseas, lent to Project Jupiter in New Mexico. By September the loan was quoted at 89 to 91 cents on the dollar. The buildings, the gas line and the tax deal stay in Doña Ana County.'] },
  { night: 0, site: 'meta-hyperion-la', num: '$27.3B', h: 'Hyperion is a cousin, not a loop', p: ['Meta’s Louisiana campus is owned by a separate company that sold $27.3B of bonds. Meta rents it and promises to cover up to about $28B of its value, so the debt stays off Meta’s own books.'] },
  { night: 1, loop: 5, num: `${x.nowhere} of 12`, h: 'Some loops have no address', p: ['AMD gave OpenAI the right to buy up to 160 million of its shares for a cent each, as OpenAI’s chip orders grow and AMD’s share price rises. Where those chips will go has not been published. The same is true of four other loops.'] },
  { night: 1, view: 'home', last: 1, h: 'Now follow one yourself', p: ['Open Loops and pick a circle to walk through it one payment at a time. Or search for a company, a campus or your state.'] }
];
