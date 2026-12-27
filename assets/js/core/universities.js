/**
 * Universities in Bangladesh, and the engineering and textile colleges that belong to one of them.
 *
 * Source: "List of universities in Bangladesh" on Wikipedia, read on 27 December 2026. The lists of the
 * University Grants Commission could not be opened that day. Universities that are only proposed are left out.
 * Each line is "name|short name". Several universities share a short name, such as DIU.
 */
const list = (text) => text.trim().split('\n').map((line) => line.trim().split('|'));

const PUBLIC = list(`
University of Dhaka|DU
University of Rajshahi|RU
University of Chittagong|CU
Jahangirnagar University|JU
Islamic University, Bangladesh|IU
Khulna University|KU
Jagannath University|JnU
Comilla University|CoU
Jatiya Kabi Kazi Nazrul Islam University|JKKNIU
Bangladesh University of Professionals|BUP
Begum Rokeya University|BRUR
University of Barisal|BU
Rabindra University, Bangladesh|RUB
Netrokona University|NkU
Kishoreganj University|KgU
Meherpur University|MU
Thakurgaon University|TU
Naogaon University|NaU
University of Bogura|UB
Shahjalal University of Science and Technology|SUST
Hajee Mohammad Danesh Science & Technology University|HSTU
Mawlana Bhashani Science and Technology University|MBSTU
Patuakhali Science and Technology University|PSTU
Noakhali Science and Technology University|NSTU
Jashore University of Science and Technology|JUST
Pabna University of Science and Technology|PUST
Gopalganj Science and Technology University|GSTU
Rangamati Science and Technology University|RmSTU
Jamalpur Science and Technology University|JSTU
Chandpur Science and Technology University|CSTU
Sunamganj Science and Technology University|SSTU
Lakshmipur Science and Technology University|LSTU
Pirojpur Science and Technology University|PrSTU
Satkhira University of Science and Technology|SaUST
Narayanganj Science and Technology University|NGSTU
Bangladesh University of Engineering & Technology|BUET
Military Institute of Science and Technology|MIST
Rajshahi University of Engineering & Technology|RUET
Khulna University of Engineering & Technology|KUET
Chittagong University of Engineering & Technology|CUET
Dhaka University of Engineering & Technology|DUET
Bangladesh Agricultural University|BAU
Gazipur Agricultural University|GAU
Sher-e-Bangla Agricultural University|SBAU
Sylhet Agricultural University|SAU
Khulna Agricultural University|KAU
Habiganj Agricultural University|HAU
Kurigram Agricultural University|KuriAU
Shariatpur Agriculture University|ShAU
Bangladesh Medical University|BMU
Chittagong Medical University|CMU
Rajshahi Medical University|RMU
Sylhet Medical University|SMU
Khulna Medical University|KMU
Chittagong Veterinary and Animal Sciences University|CVASU
Bangladesh University of Textiles|BUTEX
Bangladesh Maritime University|BMU
University of Frontier Technology, Bangladesh|UFTB
Aviation and Aerospace University Bangladesh|AAUB
National University, Bangladesh|NU
Bangladesh Open University|BOU
Islamic Arabic University|IAU
Dhaka Central University|DCU`);

const PRIVATE = list(`
International University of Business Agriculture and Technology|IUBAT
North South University|NSU
Independent University, Bangladesh|IUB
American International University-Bangladesh|AIUB
Dhaka International University|DIU
International Islamic University, Chittagong|IIUC
Asian University of Bangladesh|AUB
East West University|EWU
Gono Bishwabidyalay|GB
People's University of Bangladesh|PUB
Queens University|QU
University of Asia Pacific|UAP
Chittagong Independent University|CIU
Bangladesh University|BU
BGC Trust University Bangladesh|BGCTUB
BRAC University|BRACU
Manarat International University|MIU
Premier University, Chittagong|PU
Southern University, Bangladesh|SUB
Sylhet International University|SIU
University of Development Alternative|UODA
City University, Bangladesh|CUB
Daffodil International University|DIU
University of Liberal Arts Bangladesh|ULAB
Green University of Bangladesh|GUB
IBAIS University|IU
Leading University|LU
Northern University, Bangladesh|NUB
Prime University|PU
Southeast University|SEU
Stamford University Bangladesh|SU
State University of Bangladesh|SUB
Eastern University, Bangladesh|EU
Metropolitan University, Sylhet|MU
Millennium University|MU
Primeasia University|PAU
Royal University of Dhaka|RUD
United International University|UIU
University of Information Technology and Sciences|UITS
University of South Asia, Bangladesh|USAB
Presidency University|PU
Uttara University|UU
Victoria University of Bangladesh|VUB
World University of Bangladesh|WUB
Asa University Bangladesh|ASAUB
Bangladesh Islami University|BIU
East Delta University|EDU
Northern University of Business and Technology Khulna|NUB
Britannia University|BU
Feni University|FU
Khwaja Yunus Ali University|KYAU
European University of Bangladesh|EUB
First Capital University of Bangladesh|FCUB
BGMEA University of Fashion & Technology|BUFT
Hamdard University Bangladesh|HUB
Ishakha International University, Bangladesh|IIUB
North East University Bangladesh|NEUB
North Western University, Bangladesh|NWU
Port City International University|PCIU
Varendra University|VU
Sonargaon University|SU
Cox's Bazar International University|CBIU
Fareast International University|FIU
German University Bangladesh|GUB
North Bengal International University|NBIU
Notre Dame University Bangladesh|NDUB
Ranada Prasad Shaha University|RPSU
Brahmaputra International University|BIU
Times University Bangladesh|TMUB
Canadian University of Bangladesh|CUB
Global University Bangladesh|GUB
NPI University of Bangladesh|NPIUB
Rabindra Maitree University|RMU
University of Scholars|IUS
University of Creative Technology Chittagong|UCTC
Anwer Khan Modern University|AKMU
University of Global Village|UIGV
Khulna Khan Bahadur Ahsanullah University|KKBAU
Trust University, Barishal|TUB
University of Brahmanbaria|UOB
University of Skill Enrichment and Technology|USET
International Standard University|ISU
ZNRF University of Management Sciences|ZUMS
Bandarban University|BdU
RTM Al-Kabir Technical University|RTM-AKTU
International Islami University of Science and Technology Bangladesh|IIUSTB
Microland University of Science and Technology|MUST
Lalon University of Science & Arts|LUSA
Grameen University|GU
University of Science & Technology Chittagong|USTC
Ahsanullah University of Science and Technology|AUST
Pundra University of Science and Technology|PDUST
Bangladesh University of Business and Technology|BUBT
Atish Dipankar University of Science and Technology|ADUST
ZH Sikder University of Science & Technology|ZHSUST
Rajshahi Science & Technology University|RSTU
Bangladesh Army International University of Science & Technology|BAIUST
Bangladesh Army University of Science & Technology, Khulna|BAUST Khulna
Bangladesh Army University of Science and Technology, Saidpur|BAUST Saidpur
CCN University of Science & Technology|CCNUST
Central University of Science and Technology|CUST
Dr. Momtaz Begum University of Science and Technology|MUST
Central Women's University|CWU
Shanto-Mariam University of Creative Technology|SMUCT
Bangladesh University of Health Sciences|BUHS
Exim Bank Agricultural University Bangladesh|EBAUB
Bangladesh Army University of Engineering & Technology|BAUET
Tagore University of Creative Arts|TUCA`);

const INTERNATIONAL = list(`
Islamic University of Technology|IUT
Asian University for Women|AUW`);

const COLLEGES = list(`
Textile Engineering College, Chittagong|CTEC
Pabna Textile Engineering College|PTEC
Textile Engineering College, Noakhali|TECN
Tangail Textile Engineering College|TTEC
Barishal Textile Engineering College|BTEC
Jhenaidah Textile Engineering College|JTEC
Rangpur Textile Engineering College|RTEC
Gopalganj Textile Engineering College|GTEC
Jamalpur Textile Engineering College|JTEC
Sylhet Engineering College|SEC
Mymensingh Engineering College|MEC
Faridpur Engineering College|FEC
Barisal Engineering College|BEC`);

const names = (rows) => rows.map(([name]) => name);
export const INSTITUTES = [['Public universities', names(PUBLIC)], ['Private universities', names(PRIVATE)], ['International universities', names(INTERNATIONAL)], ['Textile and engineering colleges', names(COLLEGES)]];

const ALL = [...PUBLIC, ...PRIVATE, ...INTERNATIONAL, ...COLLEGES];
export const SHORT = Object.fromEntries(ALL);

/** Other common ways to write a name. Nobody has to confirm them. */
const SAME = {
  'Dhaka University': 'University of Dhaka', 'Rajshahi University': 'University of Rajshahi', 'Chittagong University': 'University of Chittagong', 'University of Chattogram': 'University of Chittagong', 'Chattogram University': 'University of Chittagong',
  'Barisal University': 'University of Barisal', 'Barishal University': 'University of Barisal', 'University of Barishal': 'University of Barisal', 'Cumilla University': 'Comilla University', 'National University': 'National University, Bangladesh', 'National University of Bangladesh': 'National University, Bangladesh',
  'Jessore University of Science and Technology': 'Jashore University of Science and Technology', 'BGMEA University': 'BGMEA University of Fashion & Technology', 'BRAC': 'BRAC University', 'Dhaka University of Engineering & Technology, Gazipur': 'Dhaka University of Engineering & Technology',
};
/** Former names. The search finds the university, and the person decides, because the certificate may carry the old name. */
const FORMER = {
  'Bangabandhu Sheikh Mujib Medical University': 'Bangladesh Medical University', BSMMU: 'Bangladesh Medical University', 'Bangabandhu Sheikh Mujibur Rahman Science and Technology University': 'Gopalganj Science and Technology University', BSMRSTU: 'Gopalganj Science and Technology University',
  'Bangabandhu Sheikh Mujibur Rahman Agricultural University': 'Gazipur Agricultural University', BSMRAU: 'Gazipur Agricultural University', 'Bangabandhu Sheikh Mujibur Rahman Maritime University': 'Bangladesh Maritime University', 'Sheikh Hasina University': 'Netrokona University', BIFT: 'BGMEA University of Fashion & Technology',
};

const uses = new Map();
for (const [, s] of ALL) uses.set(s.toUpperCase(), (uses.get(s.toUpperCase()) || 0) + 1);
const WELL_KNOWN = ['DU', 'RU', 'CU', 'JU', 'KU', 'NU'];
/** A short name that only one university has, so "BUTEX" is enough. Two letters are too little, apart from the oldest universities. */
export const CLEAR_NAMES = { ...Object.fromEntries(ALL.filter(([, s]) => uses.get(s.toUpperCase()) === 1 && (s.length > 2 || WELL_KNOWN.includes(s))).map(([n, s]) => [s, n])), ...SAME };
/** For the search: every short name as [other name, name], also the shared and the former ones. */
export const SEARCH_NAMES = [...ALL.map(([n, s]) => [s, n]), ...Object.entries(SAME), ...Object.entries(FORMER)];
