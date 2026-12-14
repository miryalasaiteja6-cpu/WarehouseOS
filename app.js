const sampleOrderCustomers = [
  "Rushi", "Priya", "Manu", "Lokesh", "Ashrith", "Pavan", "Ravi", "Jayanthi",
  "Taylor Morgan", "Olivia Chen", "Marcus Williams", "Sofia Rodriguez", "Ethan Patel", "Ava Thompson",
];
const sampleOrders = Array.from({ length: 950 }, (_, index) => {
  const statuses = ["Processing", "Picking", "Packed", "Shipped", "Pending"];
  const priorities = ["Standard", "Medium", "High"];
  const status = statuses[index % statuses.length];
  const priority = priorities[(index * 3) % priorities.length];
  const customer = sampleOrderCustomers[index % sampleOrderCustomers.length];
  const initials = customer.split(/[\s.]+/).filter(Boolean).slice(0, 2)
    .map((part) => [...part][0].toUpperCase()).join("");
  return {
    id: `ORD-${7830 + index}`,
    customer,
    initials,
    items: 1 + ((index * 7) % 12),
    status,
    statusClass: status.toLowerCase(),
    priority,
    priorityClass: priority.toLowerCase(),
    updated: index < 60 ? `${index % 60} min ago` : `${Math.floor(index / 60)} hr ago`,
  };
});

const dailyUseProducts = [
  ["Rice", "Raw materials", 65, 5],
  ["Wheat Flour", "Raw materials", 48, 12],
  ["Cooking Oil", "Raw materials", 180, 18],
  ["Milk", "Finished goods", 62, 6],
  ["Yogurt", "Finished goods", 48, 8],
  ["Paneer", "Finished goods", 92, 10],
  ["Eggs", "Finished goods", 84, 12],
  ["Bread", "Finished goods", 42, 7],
  ["Basmati Rice", "Raw materials", 520, 30],
  ["Sugar", "Raw materials", 55, 10],
  ["Salt", "Raw materials", 28, 6],
  ["Tea", "Finished goods", 145, 15],
  ["Coffee", "Finished goods", 210, 12],
  ["Toor Dal", "Raw materials", 155, 14],
  ["Moong Dal", "Raw materials", 168, 14],
  ["Chickpeas", "Raw materials", 110, 12],
  ["Tomatoes", "Finished goods", 35, 5],
  ["Potatoes", "Finished goods", 32, 5],
  ["Onions", "Finished goods", 38, 5],
  ["Bananas", "Finished goods", 58, 6],
  ["Apples", "Finished goods", 145, 10],
  ["Bath Soap", "Supplies", 38, 8],
  ["Laundry Detergent", "Supplies", 260, 20],
  ["Dishwashing Liquid", "Supplies", 120, 15],
  ["Tissue Pack", "Supplies", 75, 10],
];

const sampleInventoryItems = Array.from({ length: 950 }, (_, index) => {
  const [baseName, category, unitCost, packSize] = dailyUseProducts[index % dailyUseProducts.length];
  const variant = Math.floor(index / dailyUseProducts.length) + 1;
  const stock = index % 31 === 0 ? 5 : 18 + ((index * 37) % 235);
  const reorder = 20 + ((index * 11) % 45);
  const manufacture = new Date();
  manufacture.setDate(manufacture.getDate() - 30 - (index % 180));
  const expiry = new Date(manufacture);
  expiry.setDate(expiry.getDate() + 180 + (index % 365));
  const status = stock <= 10 ? "Low stock" : stock <= reorder ? "Reorder soon" : "Healthy";
  const statusClass = stock <= 10 ? "picking" : stock <= reorder ? "processing" : "shipped";
  return {
    sku: `SKU-${String(index + 1001)}`,
    name: `${baseName}${variant > 1 ? ` · Pack ${variant}` : ""}`,
    category,
    stock,
    reorder,
    location: `${["A", "B", "C", "D"][index % 4]}-${String((index % 12) + 1).padStart(2, "0")}-${String((index % 18) + 1).padStart(2, "0")}`,
    status,
    statusClass,
    unitCost: unitCost + ((index * 7) % 25),
    packSize,
    manufactureDate: manufacture.toISOString().slice(0, 10),
    expiryDate: expiry.toISOString().slice(0, 10),
    movements: [{ direction: "Inbound", quantity: packSize, location: "Receiving Dock", time: "Today, 09:42" }],
  };
});

let orders = [];
let inventoryItems = [];

const slotCandidates = [
  { location: "E-01-01", zone: "Outbound / dispatch", dispatchDistance: 0, rackLevel: 1, maxWeight: "medium", category: "", nearbySku: "" },
  { location: "E-01-02", zone: "Outbound / dispatch", dispatchDistance: 0, rackLevel: 2, maxWeight: "light", category: "", nearbySku: "" },
  { location: "E-01-03", zone: "Outbound / dispatch", dispatchDistance: 0, rackLevel: 1, maxWeight: "heavy", category: "", nearbySku: "" },
  { location: "D-01-01", zone: "Packing & sortation", dispatchDistance: 1, rackLevel: 1, maxWeight: "heavy", category: "Packaging", nearbySku: "SKU-7301" },
  { location: "C-08-03", zone: "Picking floor · packaging group", dispatchDistance: 2, rackLevel: 1, maxWeight: "heavy", category: "Packaging", nearbySku: "SKU-7301" },
  { location: "C-11-05", zone: "Picking floor · packaging group", dispatchDistance: 2, rackLevel: 1, maxWeight: "heavy", category: "Packaging", nearbySku: "SKU-3912" },
  { location: "B-04-10", zone: "Storage · packaging group", dispatchDistance: 3, rackLevel: 1, maxWeight: "heavy", category: "Packaging", nearbySku: "SKU-1093" },
  { location: "A-12-04", zone: "Hardware group", dispatchDistance: 3, rackLevel: 1, maxWeight: "heavy", category: "Hardware", nearbySku: "SKU-4829" },
  { location: "B-02-09", zone: "Supplies group", dispatchDistance: 3, rackLevel: 1, maxWeight: "heavy", category: "Supplies", nearbySku: "SKU-2156" },
];

function dateAtDayOffset(dayOffset) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + dayOffset);
  return date;
}

const expiryBatches = [
  { lot: "LOT-FD-1730", sku: "SKU-1730", product: "Cold-Pressed Orange Juice · 1 L", quantity: 48, expiryDate: dateAtDayOffset(-1), unitCost: 145, location: "D-01-03" },
  { lot: "LOT-FD-7731", sku: "SKU-7731", product: "Organic Spinach · 250 g", quantity: 28, expiryDate: dateAtDayOffset(0), unitCost: 60, location: "A-03-07" },
  { lot: "LOT-FD-2041", sku: "SKU-2041", product: "Fresh Paneer · 500 g", quantity: 36, expiryDate: dateAtDayOffset(2), unitCost: 92, location: "C-02-04" },
  { lot: "LOT-FD-9821", sku: "SKU-9821", product: "Greek Yogurt · 400 g", quantity: 54, expiryDate: dateAtDayOffset(5), unitCost: 85, location: "D-02-01" },
  { lot: "LOT-FD-6012", sku: "SKU-6012", product: "Whole Wheat Flour · 5 kg", quantity: 40, expiryDate: dateAtDayOffset(12), unitCost: 280, location: "B-05-02" },
  { lot: "LOT-FD-6118", sku: "SKU-6118", product: "Almond Milk · 1 L", quantity: 60, expiryDate: dateAtDayOffset(21), unitCost: 130, location: "D-04-05" },
  { lot: "LOT-FD-3150", sku: "SKU-3150", product: "Basmati Rice · 5 kg", quantity: 100, expiryDate: dateAtDayOffset(45), unitCost: 520, location: "B-08-03" },
  { lot: "LOT-FD-3151", sku: "SKU-3150", product: "Basmati Rice · 5 kg", quantity: 80, expiryDate: dateAtDayOffset(120), unitCost: 510, location: "B-08-04" },
];

const deliveryRoutes = [
  { id: "RTE-204", destination: "Hyderabad", stops: 12, driver: "Rushi", vehicle: "TS-09-204", eta: "10:42 AM", status: "On the way", statusClass: "shipped", delay: "On time", fuel: "72%" },
  { id: "RTE-205", destination: "Warangal", stops: 9, driver: "Priya", vehicle: "TS-09-205", eta: "11:15 AM", status: "Delayed", statusClass: "picking", delay: "24 min late", fuel: "54%" },
  { id: "RTE-206", destination: "Karimnagar", stops: 7, driver: "Manu", vehicle: "TS-09-206", eta: "11:38 AM", status: "Loading", statusClass: "picking", delay: "Departing soon", fuel: "91%" },
  { id: "RTE-207", destination: "Nizamabad", stops: 5, driver: "Lokesh", vehicle: "TS-09-207", eta: "12:05 PM", status: "On the way", statusClass: "shipped", delay: "On time", fuel: "38%" },
];

const telanganaDistricts = [
  "Adilabad", "Bhadradri Kothagudem", "Hanamkonda", "Hyderabad", "Jagtial",
  "Jangaon", "Jayashankar Bhupalpally", "Jogulamba Gadwal", "Kamareddy", "Karimnagar",
  "Khammam", "Kumuram Bheem Asifabad", "Mahabubabad", "Mahabubnagar", "Mancherial",
  "Medak", "Medchal-Malkajgiri", "Mulugu", "Nagarkurnool", "Nalgonda",
  "Narayanpet", "Nirmal", "Nizamabad", "Peddapalli", "Rajanna Sircilla",
  "Rangareddy", "Sangareddy", "Siddipet", "Suryapet", "Vikarabad",
  "Wanaparthy", "Warangal", "Yadadri Bhuvanagiri",
];

const defaultApprovedNames = [
  "Rushi", "Priya", "Manu", "Lokesh", "Ashrith", "Pavan", "Ravi", "Jayanthi",
  "S. S. Rajamouli", "S. P. Balasubrahmanyam", "Savitri", "Sobhan Babu",
  "S. V. Ranga Rao", "Sirisha Bandla", "Sri Krishnadevaraya", "Sadhguru (Jaggi Vasudev)",
];
function readPreference(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function savePreference(key, value) {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function loadApprovedNames() {
  const savedNames = readPreference("warehouse-approved-names");
  if (!savedNames) return [...defaultApprovedNames];
  try {
    const parsedNames = JSON.parse(savedNames);
    if (!Array.isArray(parsedNames)) return [...defaultApprovedNames];
    const names = parsedNames
      .filter((name) => typeof name === "string")
      .map((name) => name.trim())
      .filter((name, index, list) => name && name.length <= 60 && name.toLowerCase() !== "m.saiteja" &&
        list.findIndex((candidate) => candidate.toLowerCase() === name.toLowerCase()) === index)
      .slice(0, 40);
    return names.length ? names : [...defaultApprovedNames];
  } catch (error) {
    console.warn("Saved approved names could not be read; using the provided defaults.", error);
    return [...defaultApprovedNames];
  }
}
let approvedNames = loadApprovedNames();
let draftApprovedNames = null;

const translations = {
  "Dashboard": "డాష్‌బోర్డ్",
  "Inventory": "నిల్వలు",
  "Expiry & Wastage": "గడువు & వృథా",
  "Order Management": "ఆర్డర్ నిర్వహణ",
  "AI Demand Forecasting": "AI డిమాండ్ అంచనా",
  "Logistics & Routes": "రవాణా & మార్గాలు",
  "IoT Monitoring": "IoT పర్యవేక్షణ",
  "Reports & Analytics": "నివేదికలు & విశ్లేషణలు",
  "Settings": "సెట్టింగ్‌లు",
  "Workspace owner": "వర్క్‌స్పేస్ యజమాని",
  "Warehouse overview": "గిడ్డంగి అవలోకనం",
  "Operational snapshot": "కార్యాచరణ సారాంశం",
  "Key performance indicators · Last updated just now": "ముఖ్య పనితీరు సూచికలు · ఇప్పుడే నవీకరించబడింది",
  "Total products": "మొత్తం ఉత్పత్తులు",
  "Total inventory value": "మొత్తం నిల్వ విలువ",
  "Total orders": "మొత్తం ఆర్డర్లు",
  "Pending orders": "పెండింగ్ ఆర్డర్లు",
  "Completed deliveries": "పూర్తయిన డెలివరీలు",
  "Low stock products": "తక్కువ నిల్వ ఉత్పత్తులు",
  "Warehouse utilization": "గిడ్డంగి వినియోగం",
  "Delayed shipments": "ఆలస్యమైన షిప్‌మెంట్‌లు",
  "Daily orders": "రోజువారీ ఆర్డర్లు",
  "Order volume across the last 7 days": "గత 7 రోజుల ఆర్డర్ పరిమాణం",
  "Inventory by category": "వర్గం వారీగా నిల్వలు",
  "Product mix": "ఉత్పత్తుల పంపిణీ",
  "products": "ఉత్పత్తులు",
  "Packaging": "ప్యాకేజింగ్",
  "Hardware": "హార్డ్‌వేర్",
  "Raw materials": "ముడి పదార్థాలు",
  "Finished goods": "తయారైన వస్తువులు",
  "Order status distribution": "ఆర్డర్ స్థితి పంపిణీ",
  "Sample distribution across orders": "అన్ని ఆర్డర్ల నెరవేర్పు",
  "total orders": "మొత్తం ఆర్డర్లు",
  "Pending": "పెండింగ్",
  "Processing": "ప్రాసెసింగ్",
  "In transit": "రవాణాలో ఉంది",
  "Delivered": "డెలివరీ అయింది",
  "Today": "ఈరోజు",
  "This week": "ఈ వారం",
  "This month": "ఈ నెల",
  "Monthly warehouse performance": "నెలవారీ గిడ్డంగి పనితీరు",
  "Fulfillment, delivery, and space utilization": "ఆర్డర్ నెరవేర్పు, డెలివరీ మరియు స్థల వినియోగం",
  "Fulfillment": "ఆర్డర్ నెరవేర్పు",
  "On-time delivery": "సమయానికి డెలివరీ",
  "Utilization": "వినియోగం",
  "Live delivery tracking": "లైవ్ డెలివరీ ట్రాకింగ్",
  "Delivery locations and ETAs · Telangana region": "డెలివరీ స్థానాలు మరియు అంచనా సమయాలు · తెలంగాణ ప్రాంతం",
  "Fleet & fuel": "వాహనాలు & ఇంధనం",
  "Vehicle readiness today": "ఈరోజు వాహనాల సంసిద్ధత",
  "Total vehicles": "మొత్తం వాహనాలు",
  "Available": "అందుబాటులో ఉన్నాయి",
  "On route / service": "మార్గంలో / సర్వీసులో",
  "Fuel consumption": "ఇంధన వినియోగం",
  "Shipment alerts": "షిప్‌మెంట్ హెచ్చరికలు",
  "Recent orders": "ఇటీవలి ఆర్డర్లు",
  "Latest activity from the fulfillment queue": "ఆర్డర్ నెరవేర్పు క్యూలో తాజా కార్యకలాపాలు",
  "View all orders": "అన్ని ఆర్డర్లను చూడండి",
  "Export report": "నివేదికను ఎగుమతి చేయండి",
  "New order": "కొత్త ఆర్డర్",
  "Sample data": "నమూనా డేటా",
  "Search anything...": "ఏదైనా వెతకండి...",
  "Select warehouse district": "గిడ్డంగి జిల్లాను ఎంచుకోండి",
  "Country": "దేశం",
  "State": "రాష్ట్రం",
  "District": "జిల్లా",
  "Apply location": "స్థానాన్ని వర్తింపజేయండి",
  "India": "భారతదేశం",
  "Telangana": "తెలంగాణ",
  "Name directory": "పేర్ల జాబితా",
  "Owner & approved names": "యజమాని & ఆమోదించిన పేర్లు",
  "Approved names": "ఆమోదించిన పేర్లు",
  "Close": "మూసివేయండి",
  "Restock": "మళ్లీ నిల్వ చేయండి",
  "Stock overview": "నిల్వల అవలోకనం",
  "Stock visibility": "నిల్వల స్థితి",
  "Order management": "ఆర్డర్ నిర్వహణ",
  "Order queue": "ఆర్డర్ క్యూ",
  "Live": "లైవ్",
  "Logistics & route optimization": "రవాణా & మార్గాల ఆప్టిమైజేషన్",
  "Delivery operations": "డెలివరీ కార్యకలాపాలు",
  "Active deliveries": "క్రియాశీల డెలివరీలు",
  "Optimize routes": "మార్గాలను ఆప్టిమైజ్ చేయండి",
  "Route optimization": "మార్గాల ఆప్టిమైజేషన్",
  "AI demand forecasting": "AI డిమాండ్ అంచనా",
  "Demand intelligence · Sample model": "డిమాండ్ విశ్లేషణ · నమూనా మోడల్",
  "Forecasted orders": "అంచనా ఆర్డర్లు",
  "Forecast confidence": "అంచనా విశ్వసనీయత",
  "Demand spike expected": "డిమాండ్ పెరుగుదల అంచనా",
  "Weekly demand outlook": "వారపు డిమాండ్ అంచనా",
  "Expected order volume by day": "రోజువారీ అంచనా ఆర్డర్ పరిమాణం",
  "Planning suggestions": "ప్రణాళిక సూచనలు",
  "Reports & analytics": "నివేదికలు & విశ్లేషణలు",
  "Report data dictionary": "నివేదిక డేటా నిఘంటువు",
  "Sensor registry": "సెన్సార్ రిజిస్ట్రీ",
  "Warehouse zone overview": "గిడ్డంగి జోన్ అవలోకనం",
  "Device alerts": "పరికర హెచ్చరికలు",
  "All systems operational": "అన్ని సిస్టమ్‌లు సక్రమంగా ఉన్నాయి",
  "Language": "భాష",
  "Choose the dashboard display language.": "డాష్‌బోర్డ్ భాషను ఎంచుకోండి.",
  "System": "సిస్టమ్",
  "Follow device language": "పరికరం భాషను అనుసరించండి",
  "English interface": "ఆంగ్ల ఇంటర్‌ఫేస్",
  "Hindi interface": "హిందీ ఇంటర్‌ఫేస్",
  "Telugu interface": "తెలుగు ఇంటర్‌ఫేస్",
  "Appearance": "రూపురేఖలు",
  "Choose how the dashboard looks.": "డాష్‌బోర్డ్ రూపాన్ని ఎంచుకోండి.",
  "Follow system": "సిస్టమ్‌ను అనుసరించండి",
  "Light theme": "లైట్ థీమ్",
  "Dark theme": "డార్క్ థీమ్",
  "Light": "లైట్",
  "Dark": "డార్క్",
  "Device layout": "పరికర లేఅవుట్",
  "Auto": "ఆటో",
  "Desktop": "డెస్క్‌టాప్",
  "Mobile": "మొబైల్",
  "Choose desktop, mobile, or responsive layout.": "డెస్క్‌టాప్, మొబైల్ లేదా రెస్పాన్సివ్ లేఅవుట్ ఎంచుకోండి.",
  "Automatic responsive layout": "ఆటోమేటిక్ రెస్పాన్సివ్ లేఅవుట్",
  "Use the current screen size": "ప్రస్తుత స్క్రీన్ పరిమాణాన్ని ఉపయోగించండి",
  "Desktop layout": "డెస్క్‌టాప్ లేఅవుట్",
  "Mobile layout": "మొబైల్ లేఅవుట్",
  "Edit approved names": "ఆమోదించిన పేర్లను సవరించండి",
  "Add approved name": "ఆమోదించిన పేరును జోడించండి",
  "Add name": "పేరు జోడించండి",
  "Save names": "పేర్లను సేవ్ చేయండి",
  "Cancel": "రద్దు",
  "The workspace owner is fixed and cannot be changed here.": "వర్క్‌స్పేస్ యజమానిని ఇక్కడ మార్చలేరు.",
  "Return weight verification": "రిటర్న్ బరువు తనిఖీ",
  "Check returned damaged items against expected return weights.": "తిరిగివచ్చిన దెబ్బతిన్న వస్తువుల బరువును అంచనా బరువుతో తనిఖీ చేయండి.",
  "SIMULATED SCALE": "అనుకరణ త్రాసు",
  "Return ID": "రిటర్న్ ID",
  "Returned item": "తిరిగివచ్చిన వస్తువు",
  "Condition": "పరిస్థితి",
  "Expected": "అంచనా",
  "Measured": "కొలిచినది",
  "Variance": "తేడా",
  "Weight check": "బరువు తనిఖీ",
  "Match": "సరిపోలింది",
  "Review": "సమీక్షించండి",
  "Tolerance ±0.05 kg": "అనుమతించదగిన తేడా ±0.05 kg",
  "Scale device": "త్రాసు పరికరం",
  "Sample weights only · Connect a calibrated scale and returns system for real checks.": "నమూనా బరువులు మాత్రమే · నిజమైన తనిఖీల కోసం క్రమాంకనం చేసిన త్రాసు మరియు రిటర్న్ సిస్టమ్‌ను కనెక్ట్ చేయండి.",
  "kg variance": "kg తేడా",
  "Remove": "తొలగించండి",
  "Add between 1 and 40 unique approved names.": "1 నుండి 40 ప్రత్యేక ఆమోదిత పేర్లను జోడించండి.",
  "Approved names saved. The workspace owner was not changed.": "ఆమోదించిన పేర్లు సేవ్ అయ్యాయి. వర్క్‌స్పేస్ యజమాని మార్చబడలేదు.",
};

const hindiTranslations = {
  "Dashboard": "डैशबोर्ड",
  "Inventory": "इन्वेंटरी",
  "Expiry & Wastage": "समाप्ति और बर्बादी",
  "Order Management": "ऑर्डर प्रबंधन",
  "AI Demand Forecasting": "AI मांग पूर्वानुमान",
  "Logistics & Routes": "लॉजिस्टिक्स और मार्ग",
  "IoT Monitoring": "IoT निगरानी",
  "Reports & Analytics": "रिपोर्ट और विश्लेषण",
  "Settings": "सेटिंग्स",
  "Workspace owner": "वर्कस्पेस स्वामी",
  "Warehouse overview": "वेयरहाउस अवलोकन",
  "Operational snapshot": "परिचालन सारांश",
  "Key performance indicators · Last updated just now": "मुख्य प्रदर्शन संकेतक · अभी अपडेट किया गया",
  "Total products": "कुल उत्पाद",
  "Total inventory value": "कुल इन्वेंटरी मूल्य",
  "Total orders": "कुल ऑर्डर",
  "Pending orders": "लंबित ऑर्डर",
  "Completed deliveries": "पूरी हुई डिलीवरी",
  "Low stock products": "कम स्टॉक वाले उत्पाद",
  "Warehouse utilization": "वेयरहाउस उपयोग",
  "Delayed shipments": "विलंबित शिपमेंट",
  "Daily orders": "दैनिक ऑर्डर",
  "Order volume across the last 7 days": "पिछले 7 दिनों के ऑर्डर",
  "Inventory by category": "श्रेणी के अनुसार इन्वेंटरी",
  "Product mix": "उत्पाद वितरण",
  "products": "उत्पाद",
  "Packaging": "पैकेजिंग",
  "Hardware": "हार्डवेयर",
  "Raw materials": "कच्चा माल",
  "Finished goods": "तैयार माल",
  "Order status distribution": "ऑर्डर स्थिति वितरण",
  "Sample distribution across orders": "सभी ऑर्डर की पूर्ति",
  "total orders": "कुल ऑर्डर",
  "Pending": "लंबित",
  "Processing": "प्रक्रिया में",
  "In transit": "रास्ते में",
  "Delivered": "डिलीवर किया गया",
  "Today": "आज",
  "This week": "इस सप्ताह",
  "This month": "इस महीने",
  "Monthly warehouse performance": "मासिक वेयरहाउस प्रदर्शन",
  "Fulfillment, delivery, and space utilization": "ऑर्डर पूर्ति, डिलीवरी और जगह का उपयोग",
  "Fulfillment": "ऑर्डर पूर्ति",
  "On-time delivery": "समय पर डिलीवरी",
  "Utilization": "उपयोग",
  "Live delivery tracking": "लाइव डिलीवरी ट्रैकिंग",
  "Delivery locations and ETAs · Telangana region": "डिलीवरी स्थान और अनुमानित समय · तेलंगाना क्षेत्र",
  "Fleet & fuel": "वाहन और ईंधन",
  "Vehicle readiness today": "आज वाहनों की उपलब्धता",
  "Total vehicles": "कुल वाहन",
  "Available": "उपलब्ध",
  "On route / service": "मार्ग पर / सेवा में",
  "Fuel consumption": "ईंधन की खपत",
  "Shipment alerts": "शिपमेंट अलर्ट",
  "Recent orders": "हाल के ऑर्डर",
  "Latest activity from the fulfillment queue": "पूर्ति कतार की नवीनतम गतिविधि",
  "View all orders": "सभी ऑर्डर देखें",
  "Export report": "रिपोर्ट निर्यात करें",
  "New order": "नया ऑर्डर",
  "Sample data": "नमूना डेटा",
  "Search anything...": "कुछ भी खोजें...",
  "Select warehouse district": "वेयरहाउस जिला चुनें",
  "Country": "देश",
  "State": "राज्य",
  "District": "जिला",
  "Apply location": "स्थान लागू करें",
  "India": "भारत",
  "Telangana": "तेलंगाना",
  "Name directory": "नाम सूची",
  "Owner & approved names": "स्वामी और स्वीकृत नाम",
  "Approved names": "स्वीकृत नाम",
  "Close": "बंद करें",
  "Restock": "स्टॉक भरें",
  "Stock overview": "स्टॉक अवलोकन",
  "Stock visibility": "स्टॉक स्थिति",
  "Order management": "ऑर्डर प्रबंधन",
  "Order queue": "ऑर्डर कतार",
  "Live": "लाइव",
  "Logistics & route optimization": "लॉजिस्टिक्स और मार्ग अनुकूलन",
  "Delivery operations": "डिलीवरी संचालन",
  "Active deliveries": "सक्रिय डिलीवरी",
  "Optimize routes": "मार्ग अनुकूलित करें",
  "Route optimization": "मार्ग अनुकूलन",
  "AI demand forecasting": "AI मांग पूर्वानुमान",
  "Demand intelligence · Sample model": "मांग विश्लेषण · नमूना मॉडल",
  "Forecasted orders": "अनुमानित ऑर्डर",
  "Forecast confidence": "पूर्वानुमान विश्वसनीयता",
  "Demand spike expected": "मांग में वृद्धि की संभावना",
  "Weekly demand outlook": "साप्ताहिक मांग अनुमान",
  "Expected order volume by day": "दिन के अनुसार अनुमानित ऑर्डर",
  "Planning suggestions": "योजना सुझाव",
  "Reports & analytics": "रिपोर्ट और विश्लेषण",
  "Report data dictionary": "रिपोर्ट डेटा शब्दकोश",
  "Sensor registry": "सेंसर रजिस्टर",
  "Warehouse zone overview": "वेयरहाउस ज़ोन अवलोकन",
  "Device alerts": "डिवाइस अलर्ट",
  "All systems operational": "सभी सिस्टम चालू हैं",
  "Language": "भाषा",
  "Choose the dashboard display language.": "डैशबोर्ड की भाषा चुनें।",
  "System": "सिस्टम",
  "Follow device language": "डिवाइस की भाषा अपनाएं",
  "English interface": "अंग्रेज़ी इंटरफ़ेस",
  "Hindi interface": "हिंदी इंटरफ़ेस",
  "Telugu interface": "तेलुगु इंटरफ़ेस",
  "Appearance": "रूप-रंग",
  "Choose how the dashboard looks.": "डैशबोर्ड का रूप चुनें।",
  "Follow system": "सिस्टम के अनुसार",
  "Light theme": "लाइट थीम",
  "Dark theme": "डार्क थीम",
  "Light": "लाइट",
  "Dark": "डार्क",
  "Device layout": "डिवाइस लेआउट",
  "Auto": "ऑटो",
  "Desktop": "डेस्कटॉप",
  "Mobile": "मोबाइल",
  "Choose desktop, mobile, or responsive layout.": "डेस्कटॉप, मोबाइल या रिस्पॉन्सिव लेआउट चुनें।",
  "Automatic responsive layout": "ऑटोमैटिक रिस्पॉन्सिव लेआउट",
  "Use the current screen size": "मौजूदा स्क्रीन का आकार इस्तेमाल करें",
  "Desktop layout": "डेस्कटॉप लेआउट",
  "Mobile layout": "मोबाइल लेआउट",
  "Edit approved names": "स्वीकृत नाम संपादित करें",
  "Add approved name": "स्वीकृत नाम जोड़ें",
  "Add name": "नाम जोड़ें",
  "Save names": "नाम सहेजें",
  "Cancel": "रद्द करें",
  "The workspace owner is fixed and cannot be changed here.": "वर्कस्पेस स्वामी को यहां बदला नहीं जा सकता।",
  "Return weight verification": "रिटर्न वजन जांच",
  "Check returned damaged items against expected return weights.": "लौटे हुए क्षतिग्रस्त सामान का वजन अपेक्षित वजन से जांचें।",
  "SIMULATED SCALE": "सिम्युलेटेड तराजू",
  "Return ID": "रिटर्न ID",
  "Returned item": "लौटा हुआ सामान",
  "Condition": "स्थिति",
  "Expected": "अपेक्षित",
  "Measured": "मापा गया",
  "Variance": "अंतर",
  "Weight check": "वजन जांच",
  "Match": "मेल",
  "Review": "जांचें",
  "Tolerance ±0.05 kg": "अनुमत अंतर ±0.05 kg",
  "Scale device": "तराजू डिवाइस",
  "Sample weights only · Connect a calibrated scale and returns system for real checks.": "केवल नमूना वजन · वास्तविक जांच के लिए कैलिब्रेटेड तराजू और रिटर्न सिस्टम कनेक्ट करें।",
  "kg variance": "kg अंतर",
  "Remove": "हटाएं",
  "Add between 1 and 40 unique approved names.": "1 से 40 अलग-अलग स्वीकृत नाम जोड़ें।",
  "Approved names saved. The workspace owner was not changed.": "स्वीकृत नाम सहेजे गए। वर्कस्पेस स्वामी नहीं बदला गया।",
};

const localizedTranslations = { te: translations, hi: hindiTranslations };
const reverseTranslations = new Map(
  Object.entries(localizedTranslations).flatMap(([language, dictionary]) =>
    Object.entries(dictionary).map(([english, translated]) => [translated, english, language]),
  ).map(([translated, english]) => [translated, english]),
);

const pageDescriptions = {
  IoT: "Monitor warehouse conditions, connected equipment, and sensor health.",
  Settings: "Manage your workspace, warehouse preferences, and platform configuration.",
};

const pageLabels = {
  Dashboard: "Dashboard",
  Inventory: "Inventory",
  Expiry: "Expiry & Wastage",
  Orders: "Order Management",
  Forecasts: "AI Demand Forecasting",
  Logistics: "Logistics & Routes",
  IoT: "IoT Monitoring",
  Reports: "Reports & Analytics",
  Settings: "Settings",
};

const pageIcons = {
  Inventory: '<path d="m12 3 8.5 4.5v9L12 21l-8.5-4.5v-9L12 3Z"/><path d="m3.8 7.7 8.2 4.6 8.2-4.6M12 12.5V21"/>',
  Orders: '<path d="M6 4.5h12a1.5 1.5 0 0 1 1.5 1.5v13.5H4.5V6A1.5 1.5 0 0 1 6 4.5Z"/><path d="M8 3v3M16 3v3M4.5 9.5h15M8 13h3M8 16.5h8"/>',
  Logistics: '<path d="M3 6.5h11.5v11H3zM14.5 10h4l2.5 3v4.5h-6.5z"/><circle cx="7.5" cy="18" r="2"/><circle cx="18" cy="18" r="2"/><path d="M14.5 14h6"/>',
  Forecasts: '<path d="M4 19.5V4.5M4 19.5h16"/><path d="m6.5 15 4-4 3 2 5-6"/><path d="M15.5 7H19v3.5"/>',
  Settings: '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1a1.8 1.8 0 1 1-2.5 2.5l-.1-.1a1.8 1.8 0 0 0-3 .8v.2a1.8 1.8 0 1 1-3.6 0v-.2a1.8 1.8 0 0 0-3-.8l-.1.1a1.8 1.8 0 1 1-2.5-2.5l.1-.1a1.8 1.8 0 0 0-.8-3H4a1.8 1.8 0 1 1 0-3.6h.2a1.8 1.8 0 0 0 .8-3l-.1-.1a1.8 1.8 0 1 1 2.5-2.5l.1.1a1.8 1.8 0 0 0 3-.8V2a1.8 1.8 0 1 1 3.6 0v.2a1.8 1.8 0 0 0 3 .8l.1-.1a1.8 1.8 0 1 1 2.5 2.5l-.1.1a1.8 1.8 0 0 0 .8 3h.2a1.8 1.8 0 1 1 0 3.6h-.2a1.8 1.8 0 0 0-.8 2.9Z"/>',
};

const toast = document.getElementById("toast");
const pageContent = document.getElementById("pageContent");
const searchInput = document.getElementById("globalSearch");
const searchBox = document.querySelector(".search-box");
const searchToggle = document.getElementById("searchToggle");
const notificationButton = document.getElementById("notificationButton");
const notificationPanel = document.getElementById("notificationPanel");
let toastTimeout;
let activePage = "Dashboard";
let routesOptimized = false;
const savedDistrict = readPreference("warehouse-district");
let currentDistrict = telanganaDistricts.includes(savedDistrict) ? savedDistrict : "Hyderabad";
let warehouseDataState = "loading";
let warehouseDataRequest;
const warehouseRequestTimeout = 12000;
const pendingWarehouseWrites = new Map();
let ordersQuery = "";
let stockAdjustmentPending = false;
const savedLanguage = readPreference("warehouse-language");
let languagePreference = ["system", "en", "te", "hi"].includes(savedLanguage) ? savedLanguage : "system";
let currentLanguage = resolveLanguage(languagePreference);
const savedTheme = readPreference("warehouse-theme");
let themePreference = ["system", "light", "light-blue", "dark", "dark-blue"].includes(savedTheme) ? savedTheme : "light";
const savedDeviceView = readPreference("warehouse-device-view");
let deviceViewPreference = ["auto", "desktop", "mobile"].includes(savedDeviceView) ? savedDeviceView : "auto";

function resolveLanguage(preference) {
  if (preference === "en" || preference === "te" || preference === "hi") return preference;
  const preferredLanguages = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const language of preferredLanguages) {
    const code = language.toLowerCase().split("-")[0];
    if (["en", "te", "hi"].includes(code)) return code;
  }
  return "en";
}

function applyTheme() {
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const isBlueTheme = themePreference.endsWith("-blue");
  const theme = themePreference === "system"
    ? (prefersDark ? "dark" : "light")
    : themePreference.replace("-blue", "");
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.themeVariant = isBlueTheme ? "blue" : "default";
  document.getElementById("themeSelect").value = themePreference;
  const themeRadio = document.querySelector(`input[name="settingsTheme"][value="${themePreference}"]`);
  if (themeRadio) themeRadio.checked = true;
  document.querySelector('meta[name="theme-color"]').content = theme === "dark"
    ? (isBlueTheme ? "#0f1b2b" : "#0c0c0c")
    : (isBlueTheme ? "#eff7fc" : "#f5f6f4");
}

function applyDeviceView() {
  document.documentElement.dataset.deviceView = deviceViewPreference;
  document.getElementById("appShell").dataset.deviceView = deviceViewPreference;
  document.getElementById("deviceViewSelect").value = deviceViewPreference;
  const deviceRadio = document.querySelector(`input[name="deviceView"][value="${deviceViewPreference}"]`);
  if (deviceRadio) deviceRadio.checked = true;
  if (getComputedStyle(document.getElementById("mobileMenu")).display === "none") setNavigationOpen(false);
}

function escapeHTML(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function formatRegion() {
  const districtSuffix = currentLanguage === "te" ? " జిల్లా" : currentLanguage === "hi" ? " ज़िला" : "";
  const district = `${currentDistrict}${districtSuffix}`;
  const state = currentLanguage === "te" ? "తెలంగాణ" : currentLanguage === "hi" ? "तेलंगाना" : "Telangana";
  return `${district}, ${state}`;
}

function updateRegion() {
  const region = formatRegion();
  const values = {
    districtLabel: region,
    regionDisplay: region,
    breadcrumbLocation: region.replace(", ", " · "),
    warehouseName: currentLanguage === "te" ? "తెలంగాణ గిడ్డంగి" : currentLanguage === "hi" ? "तेलंगाना वेयरहाउस" : "Telangana Warehouse",
  };
  Object.entries(values).forEach(([id, value]) => {
    const element = document.getElementById(id);
    if (element.textContent !== value) element.textContent = value;
  });
}

function applyTranslations() {
  const dictionary = localizedTranslations[currentLanguage];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (node.parentElement?.closest('[translate="no"]')) continue;
    const original = node.nodeValue;
    const trimmed = original.trim();
    if (!trimmed) continue;
    const english = reverseTranslations.get(trimmed) ?? trimmed;
    const translated = dictionary?.[english] ?? english;
    if (translated) {
      const start = original.length - original.trimStart().length;
      const end = original.length - original.trimEnd().length;
      node.nodeValue = `${original.slice(0, start)}${translated}${end ? original.slice(-end) : ""}`;
    }
  }
  document.documentElement.lang = currentLanguage;
  document.getElementById("globalSearch").placeholder =
    dictionary?.["Search anything..."] ?? "Search anything...";
  updateRegion();
}

function initializePreferences() {
  const districtSelect = document.getElementById("districtSelect");
  districtSelect.innerHTML = telanganaDistricts
    .map((district) => `<option value="${escapeHTML(district)}">${escapeHTML(district)}</option>`)
    .join("");
  renderApprovedNameDisplays();
  updateApprovedNameOptions();
  document.getElementById("languageSelect").value = languagePreference;
  districtSelect.value = currentDistrict;
  updateRegion();
  applyTranslations();
  applyTheme();
  applyDeviceView();
}

function renderApprovedNameDisplays() {
  const markup = approvedNames
    .map((name) => `<span class="approved-name" translate="no">${escapeHTML(name)}</span>`)
    .join("");
  const dialogList = document.getElementById("approvedNameList");
  if (dialogList) dialogList.innerHTML = markup;
  const settingsList = document.getElementById("settingsApprovedNameList");
  if (settingsList) settingsList.innerHTML = markup;
}

function updateApprovedNameOptions() {
  const customerSelect = document.querySelector('[name="customer"]');
  if (!customerSelect) return;
  customerSelect.innerHTML =
    '<option value="" selected disabled>Select an approved name</option>' +
    approvedNames.map((name) => `<option value="${escapeHTML(name)}" translate="no">${escapeHTML(name)}</option>`).join("");
}

function renderApprovedNameEditor() {
  document.getElementById("approvedNameEditorList").innerHTML = draftApprovedNames
    .map((name, index) => `
      <label class="approved-editor-row">
        <span class="sr-only">Approved name ${index + 1}</span>
        <input type="text" maxlength="60" required value="${escapeHTML(name)}" data-approved-name-index="${index}" />
        <button class="approved-remove-button" type="button" data-remove-approved-name="${index}" aria-label="Remove ${escapeHTML(name)}">Remove</button>
      </label>
    `).join("");
}

function openApprovedNamesEditor() {
  draftApprovedNames = [...approvedNames];
  renderApprovedNameEditor();
  document.getElementById("approvedNameList").hidden = true;
  document.querySelector(".approved-name-actions").hidden = true;
  document.getElementById("approvedNamesForm").hidden = false;
  document.getElementById("newApprovedName").focus();
}

function closeApprovedNamesEditor() {
  draftApprovedNames = null;
  document.getElementById("approvedNamesForm").hidden = true;
  document.getElementById("approvedNameList").hidden = false;
  document.querySelector(".approved-name-actions").hidden = false;
}

function hasWarehouseData() {
  return warehouseDataState === "ready" || warehouseDataState === "sample";
}

function formatWarehouseCount(count) {
  return hasWarehouseData() ? count.toLocaleString() : "—";
}

function countPendingOrders() {
  return orders.filter((order) => ["pending", "processing", "picking", "packed"].includes(order.statusClass)).length;
}

function countLowStock() {
  return inventoryItems.filter((item) => item.stock <= item.reorder).length;
}

function calculateInventoryValue() {
  return inventoryItems.reduce((total, item) => total + (Number(item.stock) || 0) * (Number(item.unitCost) || 0), 0);
}

function formatInventoryValue(value) {
  if (!hasWarehouseData()) return "—";
  if (value >= 10000000) return `₹${(value / 10000000).toFixed(2)} Cr`;
  if (value >= 100000) return `₹${(value / 100000).toFixed(2)} L`;
  if (value >= 1000) return `₹${(value / 1000).toFixed(1)} K`;
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
}

function warehouseEmptyMessage(records, query) {
  if (warehouseDataState === "loading") return `Loading ${records}…`;
  if (warehouseDataState === "unavailable") return `Could not load ${records}.`;
  if (query) return `No ${records} match your search.`;
  return `No ${records} are recorded for ${currentDistrict}.`;
}

function matchesOrderSearch(order, query) {
  const dictionary = localizedTranslations[currentLanguage];
  return [
    order.id, order.customer, order.status, order.priority,
    dictionary?.[order.status], dictionary?.[order.priority],
  ].some((value) => value?.toLowerCase().includes(query));
}

function matchesInventorySearch(item, query) {
  const translatedCategory = localizedTranslations[currentLanguage]?.[item.category];
  return [item.sku, item.name, item.category, item.location, translatedCategory]
    .some((value) => value?.toLowerCase().includes(query));
}

function renderOrders(query = "") {
  const ordersTable = document.getElementById("ordersTable");
  if (!ordersTable) return;
  ordersQuery = query;
  const normalizedQuery = query.trim().toLowerCase();
  const matchingOrders = orders.filter((order) => matchesOrderSearch(order, normalizedQuery));
  const visibleOrders = activePage === "Dashboard" && !normalizedQuery ? matchingOrders.slice(0, 4) : matchingOrders;

  ordersTable.innerHTML = visibleOrders.map((order, index) => `
    <tr>
      <td class="order-id" translate="no">${escapeHTML(order.id)}</td>
      <td><span class="customer-cell" translate="no"><span class="customer-avatar avatar-${(index % 5) + 1}">${escapeHTML(order.initials)}</span>${escapeHTML(order.customer)}</span></td>
      <td>${order.items} items</td>
      <td><span class="status-pill status-${escapeHTML(order.statusClass)}">${escapeHTML(order.status)}</span></td>
      <td><span class="priority-pill priority-${escapeHTML(order.priorityClass)}">${escapeHTML(order.priority)}</span></td>
      <td>${escapeHTML(order.updated)}</td>
    </tr>
  `).join("");
  const ordersEmpty = document.getElementById("ordersEmpty");
  ordersEmpty.textContent = warehouseEmptyMessage("orders", normalizedQuery);
  ordersEmpty.hidden = visibleOrders.length > 0;
  document.getElementById("ordersCount").innerHTML =
    `Showing <strong>${visibleOrders.length}</strong> of <strong>${formatWarehouseCount(orders.length)}</strong> orders`;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove("visible"), 2800);
}

async function postWarehouseJson(path, data, failureMessage, method = "POST") {
  const body = JSON.stringify(data);
  const fingerprint = `${path}\n${body}`;
  let key = pendingWarehouseWrites.get(fingerprint);
  if (!key) {
    key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
    pendingWarehouseWrites.set(fingerprint, key);
  }

  const request = new AbortController();
  const timeout = window.setTimeout(() => request.abort(), warehouseRequestTimeout);
  const unconfirmed = "The server did not confirm this change. Retry with the same details.";
  try {
    const response = await fetch(path, {
      method,
      headers: { "Content-Type": "application/json", "Idempotency-Key": key },
      body,
      signal: request.signal,
    }).catch(() => { throw new Error(unconfirmed); });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      if (response.status >= 400 && response.status < 500) {
        pendingWarehouseWrites.delete(fingerprint);
        throw new Error(payload?.error || failureMessage);
      }
      throw new Error(unconfirmed);
    }
    if (!payload || typeof payload !== "object" || typeof (payload.id ?? payload.sku) !== "string") {
      throw new Error(unconfirmed);
    }
    pendingWarehouseWrites.delete(fingerprint);
    return { payload, replayed: response.headers.get("Idempotency-Replayed") === "true" };
  } finally {
    window.clearTimeout(timeout);
  }
}

function getWarehouseAssistantAnswer(question) {
  const normalizedQuestion = question.toLowerCase();
  if (/\b(out of stock|stockout|zero stock|no stock)\b/.test(normalizedQuestion)) {
    if (!hasWarehouseData()) return "Inventory data is loading or unavailable. Check the warehouse data status and try again.";
    const outOfStockItems = inventoryItems.filter((item) => item.stock === 0);
    if (!outOfStockItems.length) {
      return `No products are at zero stock among the ${inventoryItems.length} listed SKUs for ${currentDistrict}.`;
    }
    return `Out of stock:\n${outOfStockItems.map((item) => `${item.name} (${item.sku})`).join("\n")}`;
  }

  if (/\b(capacity|utilization|space available|warehouse full)\b/.test(normalizedQuestion)) {
    return "The dashboard shows 82.4% warehouse utilization, leaving an illustrative 17.6% capacity available. This is sample data, not a live capacity reading.";
  }

  if (/\b(delayed|delay|late|behind schedule)\b/.test(normalizedQuestion)) {
    if (!hasWarehouseData()) return "Order data is loading or unavailable. Check the warehouse data status and try again.";
    const delayedOrders = orders.filter((order) => /delay|late/i.test(order.status));
    const delayedRoutes = deliveryRoutes.filter((route) => /delay|late/i.test(`${route.status} ${route.delay}`));
    const orderSummary = delayedOrders.length
      ? `Delayed orders: ${delayedOrders.map((order) => order.id).join(", ")}.`
      : "No delayed status appears in the recent order records.";
    const routeSummary = delayedRoutes.length
      ? `Delayed route details: ${delayedRoutes.map((route) => `${route.id} to ${route.destination} (${route.delay})`).join("; ")}.`
      : "No route is marked delayed in the listed route details.";
    return `${orderSummary} ${routeSummary} The dashboard reports 8 delayed shipments overall; these are illustrative sample figures.`;
  }

  if (/\b(low inventory|low stock|reorder|below.*stock)\b/.test(normalizedQuestion)) {
    if (!hasWarehouseData()) return "Inventory data is loading or unavailable. Check the warehouse data status and try again.";
    const lowStockItems = inventoryItems
      .filter((item) => item.stock <= item.reorder)
      .sort((first, second) => (first.stock - first.reorder) - (second.stock - second.reorder));
    if (!lowStockItems.length) {
      return `No listed products are at or below their reorder point across ${inventoryItems.length} SKUs for ${currentDistrict}.`;
    }
    return `Products at or below their reorder point:\n${lowStockItems.map((item) =>
      `${item.name} (${item.sku}) — ${item.stock} on hand; reorder point ${item.reorder}`,
    ).join("\n")}`;
  }

  return "I can help with out-of-stock products, low inventory, warehouse capacity, and delayed orders. Ask one of those questions to see the current sample data.";
}

function appendWarehouseAssistantMessage(message, type) {
  const bubble = document.createElement("p");
  bubble.className = `assistant-message assistant-message-${type}`;
  if (type === "user") bubble.translate = false;
  bubble.textContent = message;
  const messages = document.getElementById("assistantMessages");
  messages.appendChild(bubble);
  messages.scrollTop = messages.scrollHeight;
}

function askWarehouseAssistant(question) {
  const trimmedQuestion = question.trim();
  if (!trimmedQuestion) return;
  appendWarehouseAssistantMessage(trimmedQuestion, "user");
  appendWarehouseAssistantMessage(getWarehouseAssistantAnswer(trimmedQuestion), "bot");
}

function setWarehouseAssistantOpen(isOpen) {
  const launcher = document.getElementById("assistantLauncher");
  document.getElementById("warehouseAssistant").hidden = !isOpen;
  launcher.setAttribute("aria-expanded", String(isOpen));
  if (isOpen) document.getElementById("assistantInput").focus();
  else launcher.focus();
}

function navigateTo(page, query = "") {
  activePage = page;
  document.querySelectorAll(".nav-link[data-page]").forEach((link) => {
    const isCurrentPage = link.dataset.page === page;
    link.classList.toggle("active", isCurrentPage);
    if (isCurrentPage) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  setNavigationOpen(false);

  document.getElementById("breadcrumbCurrent").textContent = pageLabels[page] ?? page;

  if (page === "Dashboard") {
    renderDashboard(query);
    focusPageHeading();
    return;
  }

  if (page === "Inventory") {
    renderInventory(query);
    focusPageHeading();
    return;
  }
  if (page === "Expiry") {
    renderExpiryDashboard();
    focusPageHeading();
    return;
  }
  if (page === "Orders") {
    renderOrdersPage(query);
    focusPageHeading();
    return;
  }
  if (page === "Logistics") {
    renderLogistics();
    focusPageHeading();
    return;
  }
  if (page === "Forecasts") {
    renderForecasts();
    focusPageHeading();
    return;
  }
  if (page === "IoT") {
    renderIoT();
    focusPageHeading();
    return;
  }
  if (page === "Reports") {
    renderReports();
    focusPageHeading();
    return;
  }
  if (page === "Settings") {
    renderSettings();
    focusPageHeading();
    return;
  }

  const description = pageDescriptions[page];
  if (!description) return;
  pageContent.innerHTML = `
    <section class="page-placeholder">
      <span class="placeholder-icon"><svg viewBox="0 0 24 24" fill="none">${pageIcons[page]}</svg></span>
      <div class="eyebrow"><span class="eyebrow-line"></span>WAREHOUSE OPERATIONS</div>
      <h2>${page}</h2>
      <p>${description}</p>
      <button class="button button-primary placeholder-back" data-goto="Dashboard">← Back to dashboard</button>
    </section>
    <footer class="page-footer"><span>© ${new Date().getFullYear()} Warehouse</span><span><span class="footer-status-dot"></span>All systems operational</span><span>Powered by <strong>Warehouse Intelligence</strong></span></footer>`;
  focusPageHeading();
}

function focusPageHeading() {
  const heading = pageContent.querySelector("h1, h2");
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}

function createQrMarkup(value, size = 180) {
  return `<div class="qr-generated" data-qr-value="${escapeHTML(value)}" style="width:${size}px;height:${size}px" role="img" aria-label="QR code for ${escapeHTML(value)}"></div>`;
}

function renderGeneratedQrCodes(root = document) {
  if (typeof QRCode !== "function") return;
  root.querySelectorAll("[data-qr-value]").forEach((element) => {
    if (element.dataset.rendered === "true") return;
    element.dataset.rendered = "true";
    new QRCode(element, {
      text: element.dataset.qrValue,
      width: element.offsetWidth || 180,
      height: element.offsetHeight || 180,
      correctLevel: QRCode.CorrectLevel.M,
    });
  });
}

function openAddProductDialog() {
  document.getElementById("qrDetailDialog")?.close();
  const dialog = document.getElementById("productDialog");
  const form = document.getElementById("productForm");
  delete form.dataset.editSku;
  form.reset();
  form.elements.sku.disabled = false;
  document.getElementById("productDialogTitle").textContent = "Add product";
  dialog.querySelector(".dialog-description").textContent = "Add a daily-use product and its cost, dates, and storage location.";
  form.querySelector('[type="submit"]').textContent = "Add product";
  dialog.querySelector(".form-error").hidden = true;
  dialog.showModal();
}

function openEditProduct(sku) {
  const item = inventoryItems.find((entry) => entry.sku === sku);
  if (!item) {
    showToast("No inventory item matches that SKU.");
    return;
  }
  const dialog = document.getElementById("productDialog");
  const form = document.getElementById("productForm");
  form.dataset.editSku = item.sku;
  document.getElementById("productDialogTitle").textContent = "Edit product";
  dialog.querySelector(".dialog-description").textContent = "Update the product details and inventory totals.";
  form.elements.sku.value = item.sku;
  form.elements.sku.disabled = true;
  form.elements.name.value = item.name;
  form.elements.category.value = item.category;
  form.elements.location.value = item.location;
  form.elements.stock.value = item.stock;
  form.elements.reorder.value = item.reorder;
  form.elements.unitCost.value = Number(item.unitCost) || 0;
  form.elements.manufactureDate.value = item.manufactureDate || "";
  form.elements.expiryDate.value = item.expiryDate || "";
  form.querySelector('[type="submit"]').textContent = "Save changes";
  form.querySelector(".form-error").hidden = true;
  document.getElementById("qrDetailDialog")?.close();
  dialog.showModal();
}

function openQrProduct(sku) {
  const item = inventoryItems.find((entry) => entry.sku === sku);
  if (!item) {
    showToast("No inventory item matches that QR code.");
    return;
  }
  const detailDialog = document.getElementById("qrDetailDialog");
  detailDialog.dataset.sku = item.sku;
  const title = document.getElementById("qrDetailTitle");
  title.translate = false;
  title.textContent = item.name;
  const movementDate = new Intl.DateTimeFormat(document.documentElement.lang, { dateStyle: "medium", timeStyle: "short" });
  document.getElementById("qrDetailContent").innerHTML = `
    <div class="qr-detail-grid">
      <div class="qr-detail-code">${createQrMarkup(item.sku, 150)}<strong translate="no">${escapeHTML(item.sku)}</strong></div>
      <div class="qr-detail-info">
        <div><strong>Category</strong><span>${escapeHTML(item.category)}</span></div>
        <div><strong>On hand</strong><span>${item.stock} units</span></div>
        <div><strong>Storage location</strong><span translate="no">${escapeHTML(item.location)}</span></div>
        <div><strong>Stock status</strong><span>${escapeHTML(item.status)}</span></div>
        <div><strong>Reorder point</strong><span>${item.reorder} units</span></div>
        <div><strong>Unit cost</strong><span>₹${(Number(item.unitCost) || 0).toLocaleString("en-IN")}</span></div>
        <div><strong>Inventory amount</strong><span>₹${((Number(item.stock) || 0) * (Number(item.unitCost) || 0)).toLocaleString("en-IN")}</span></div>
        <div><strong>Manufacture date</strong><span>${escapeHTML(item.manufactureDate || "Not set")}</span></div>
        <div><strong>Expiry date</strong><span>${escapeHTML(item.expiryDate || "Not set")}</span></div>
        <div><strong>Unique QR</strong><span translate="no">${escapeHTML(item.sku)}</span></div>
      </div>
    </div>
    <form id="qrStockForm" data-sku="${escapeHTML(item.sku)}">
      <div class="qr-stock-control"><label class="form-field" style="margin:0;max-width:90px">Stock change<input id="qrStockQuantity" name="quantity" type="number" value="1" required /></label><button class="button button-primary" type="submit" ${warehouseDataState === "ready" && !stockAdjustmentPending ? "" : "disabled"}>Update stock</button><span class="summary-note">Use a negative value for outbound movement.</span></div>
      <p class="form-error" role="alert" hidden></p>
    </form>
    <form class="qr-product-edit-form" id="qrProductEditForm" data-sku="${escapeHTML(item.sku)}">
      <h3>Edit product details</h3>
      <div class="qr-product-edit-grid">
        <label class="form-field">Product name<input name="name" type="text" maxlength="80" value="${escapeHTML(item.name)}" required /></label>
        <label class="form-field">Category<select name="category" required><option value="Finished goods" ${item.category === "Finished goods" ? "selected" : ""}>Finished goods</option><option value="Raw materials" ${item.category === "Raw materials" ? "selected" : ""}>Raw materials</option><option value="Packaging" ${item.category === "Packaging" ? "selected" : ""}>Packaging</option><option value="Hardware" ${item.category === "Hardware" ? "selected" : ""}>Hardware</option><option value="Supplies" ${item.category === "Supplies" ? "selected" : ""}>Supplies</option></select></label>
        <label class="form-field">Storage location<input name="location" type="text" maxlength="30" value="${escapeHTML(item.location)}" required /></label>
        <label class="form-field">Current stock<input name="stock" type="number" min="0" max="2147483647" value="${item.stock}" required /></label>
        <label class="form-field">Reorder point<input name="reorder" type="number" min="0" max="2147483647" value="${item.reorder}" required /></label>
        <label class="form-field">Unit cost (₹)<input name="unitCost" type="number" min="0" max="100000000" step="0.01" value="${Number(item.unitCost) || 0}" required /></label>
        <label class="form-field">Manufacture date<input name="manufactureDate" type="date" value="${escapeHTML(item.manufactureDate || "")}" required /></label>
        <label class="form-field">Expiry date<input name="expiryDate" type="date" value="${escapeHTML(item.expiryDate || "")}" required /></label>
      </div>
      <p class="form-error" role="alert" hidden></p>
      <div class="dialog-actions"><button class="button button-secondary" type="button" data-open-add-product>Add new product</button><button class="button button-primary" type="submit">Save product changes</button></div>
    </form>
    <div class="qr-movement"><h3>Recent movement</h3>${item.movements.length ? item.movements.map((movement) => `
      <div class="movement-row"><strong>${escapeHTML(movement.direction)}</strong><span>${movement.quantity} units</span><span translate="no">${escapeHTML(movement.location)}</span><span>${escapeHTML(movement.movedAt ? movementDate.format(new Date(movement.movedAt)) : movement.time)}</span></div>
    `).join("") : '<div class="empty-state">No movement recorded.</div>'}</div>`;
  if (!detailDialog.open) detailDialog.showModal();
  renderGeneratedQrCodes(detailDialog);
}

const qrScannerDialog = document.getElementById("qrScannerDialog");
const qrScannerInput = document.getElementById("qrScannerInput");
const qrCameraPreview = document.getElementById("qrCameraPreview");
const qrCameraStatus = document.getElementById("qrCameraStatus");
const qrScanFrame = document.getElementById("qrScanFrame");
const qrCameraStart = document.getElementById("startQrCamera");
const qrImageUpload = document.getElementById("qrImageUpload");
const qrCanvas = document.createElement("canvas");
let qrNativeDetector;
let qrScanSession = null;

function openQrScanner() {
  if (qrScannerDialog.open) return;
  closeQrScanSession();
  qrScanSession = {};
  qrScannerInput.value = "";
  qrCameraStatus.textContent = "Camera preview";
  qrScannerDialog.showModal();
  qrScannerInput.focus();
}

function isQrScanActive(session) {
  return Boolean(session && qrScanSession === session && qrScannerDialog.open);
}

function finishQrScan(value) {
  const query = value.trim().toUpperCase();
  const exactSku = inventoryItems.find((entry) => entry.sku === value);
  let matches = exactSku ? [exactSku] : [];
  if (!exactSku && query) {
    matches = inventoryItems.filter((entry) => entry.sku.toUpperCase() === query);
    if (!matches.length) matches = inventoryItems.filter((entry) => entry.name.toUpperCase() === query);
  }
  if (matches.length !== 1) {
    if (!query) qrCameraStatus.textContent = "Enter a SKU or product name.";
    else if (matches.length > 1) qrCameraStatus.textContent = "Multiple products match. Enter the exact SKU.";
    else qrCameraStatus.textContent = "No inventory item matches that QR code.";
    return false;
  }
  closeQrScanSession();
  qrScannerDialog.close();
  openQrProduct(matches[0].sku);
  return true;
}

async function readQrCode(source, width, height) {
  if (qrNativeDetector === undefined) {
    qrNativeDetector = null;
    if (typeof BarcodeDetector === "function") {
      try {
        qrNativeDetector = new BarcodeDetector({ formats: ["qr_code"] });
      } catch {
        // The native detector may be present on devices that cannot use it.
      }
    }
  }
  if (qrNativeDetector) {
    try {
      const [code] = await qrNativeDetector.detect(source);
      if (code?.rawValue) return code.rawValue;
    } catch {
      qrNativeDetector = null;
    }
  }
  if (typeof jsQR !== "function") {
    if (qrNativeDetector) return "";
    throw new Error("QR decoding is unavailable.");
  }

  const scale = Math.min(1, 1920 / Math.max(width, height));
  qrCanvas.width = Math.max(1, Math.round(width * scale));
  qrCanvas.height = Math.max(1, Math.round(height * scale));
  const context = qrCanvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("QR decoding is unavailable.");
  context.drawImage(source, 0, 0, qrCanvas.width, qrCanvas.height);
  const pixels = context.getImageData(0, 0, qrCanvas.width, qrCanvas.height);
  return jsQR(pixels.data, pixels.width, pixels.height)?.data ?? "";
}

async function scanQrFrame(session, stream) {
  if (!isQrScanActive(session) || session.stream !== stream) return;
  if (qrCameraPreview.videoWidth) {
    try {
      const value = await readQrCode(qrCameraPreview, qrCameraPreview.videoWidth, qrCameraPreview.videoHeight);
      if (!isQrScanActive(session) || session.stream !== stream) return;
      if (value && finishQrScan(value)) return;
    } catch {
      if (isQrScanActive(session) && session.stream === stream) {
        resetQrCamera(session);
        qrCameraStatus.textContent = "Camera QR scan unavailable. Upload an image or enter the SKU.";
      }
      return;
    }
  }
  session.timer = window.setTimeout(() => void scanQrFrame(session, stream), 700);
}

async function startQrCamera() {
  const session = qrScanSession;
  if (!isQrScanActive(session) || qrCameraStart.disabled) return;
  if (!navigator.mediaDevices?.getUserMedia) {
    qrCameraStatus.textContent = "Camera unavailable. Upload a QR image or enter the SKU.";
    return;
  }
  qrCameraStart.disabled = true;
  qrCameraStatus.textContent = "Waiting for camera access…";

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
      audio: false,
    });
    if (!isQrScanActive(session)) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    session.stream = stream;
    qrCameraPreview.srcObject = stream;
    qrCameraPreview.hidden = false;
    qrScanFrame.hidden = false;
    qrCameraStatus.textContent = "Point the camera at a QR code.";
    for (const track of stream.getVideoTracks()) {
      track.addEventListener("ended", () => {
        if (!isQrScanActive(session) || session.stream !== stream) return;
        resetQrCamera(session);
        qrCameraStatus.textContent = "Camera disconnected. Upload an image or enter the SKU.";
      }, { once: true });
    }
    void scanQrFrame(session, stream);
  } catch {
    if (isQrScanActive(session)) {
      resetQrCamera(session);
      qrCameraStatus.textContent = "Camera access unavailable. Upload a QR image or enter the SKU.";
    }
  }
}

function resetQrCamera(session) {
  window.clearTimeout(session.timer);
  session.stream?.getTracks().forEach((track) => track.stop());
  session.stream = null;
  qrCameraPreview.pause();
  qrCameraPreview.srcObject = null;
  qrCameraPreview.hidden = true;
  qrScanFrame.hidden = true;
  qrCameraStart.disabled = false;
}

function closeQrScanSession() {
  if (!qrScanSession) return;
  resetQrCamera(qrScanSession);
  qrScanSession = null;
}

async function scanQrImage() {
  const session = qrScanSession;
  const file = qrImageUpload.files?.[0];
  qrImageUpload.value = "";
  if (!file || !isQrScanActive(session)) return;
  const request = Symbol();
  session.upload = request;
  qrCameraStatus.textContent = "Reading QR image…";

  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!isQrScanActive(session) || session.upload !== request) return;
    const value = await readQrCode(image, image.naturalWidth, image.naturalHeight);
    if (!isQrScanActive(session) || session.upload !== request) return;
    if (value) finishQrScan(value);
    else qrCameraStatus.textContent = "No QR code found in that image.";
  } catch {
    if (isQrScanActive(session) && session.upload === request) {
      qrCameraStatus.textContent = "The QR image could not be read.";
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}

function setNavigationOpen(isOpen, restoreFocus = false) {
  document.getElementById("appShell").classList.toggle("nav-open", isOpen);
  document.getElementById("sidebar").classList.toggle("mobile-open", isOpen);
  const menuButton = document.getElementById("mobileMenu");
  menuButton.setAttribute("aria-expanded", String(isOpen));
  menuButton.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
  if (isOpen) document.querySelector('#sidebar .nav-link[aria-current="page"]')?.focus();
  else if (restoreFocus) menuButton.focus();
}

function renderInventory(query = "") {
  const lowStock = countLowStock();
  const inventoryValue = calculateInventoryValue();
  pageContent.innerHTML = `
    <div class="page-title-row">
      <div><div class="eyebrow"><span class="eyebrow-line"></span>QR INVENTORY CONTROL</div><h1>Inventory</h1><p class="page-subtitle">Scan, locate, update, and track every product.</p></div>
      <div class="title-actions"><button class="button button-secondary" id="inventoryExport" ${hasWarehouseData() ? "" : "disabled"}><svg viewBox="0 0 24 24" fill="none"><path d="M12 3.5v11m0 0 4-4m-4 4-4-4M5 16v4h14v-4"/></svg>Export stock</button><button class="button button-secondary" id="addProductButton" ${warehouseDataState === "ready" || warehouseDataState === "sample" ? "" : "disabled"}><svg viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14"/></svg>Add product</button><button class="button button-primary" id="openQrScanner"><svg viewBox="0 0 24 24" fill="none"><path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4"/><path d="M7 12h10"/></svg>Scan QR code</button></div>
    </div>
    <div class="inventory-summary">
      <article class="metric-card"><span class="metric-label">Inventory SKUs</span><div class="metric-value">${formatWarehouseCount(inventoryItems.length)}</div><span class="summary-note">Products in this district</span></article>
      <article class="metric-card"><span class="metric-label">Low stock</span><div class="metric-value">${formatWarehouseCount(lowStock)}</div><span class="summary-note summary-warning">Items at or below reorder point</span></article>
      <article class="metric-card"><span class="metric-label">Units on hand</span><div class="metric-value">${formatWarehouseCount(inventoryItems.reduce((sum, item) => sum + item.stock, 0))}</div><span class="summary-note">At ${escapeHTML(currentDistrict)}, Telangana</span></article>
      <article class="metric-card"><span class="metric-label">Total inventory value</span><div class="metric-value" title="₹${Math.round(inventoryValue).toLocaleString("en-IN")}">${formatInventoryValue(inventoryValue)}</div><span class="summary-note">Stock × unit cost</span></article>
    </div>
    <section class="panel slot-allocation-panel">
      <div class="panel-heading inventory-heading"><div><h2>Smart slot allocation</h2><p>Recommend a storage location for incoming stock using movement, weight, and similar products.</p></div><span class="live-badge"><span></span>SAMPLE RULES</span></div>
      <form class="slot-allocation-form" id="slotAllocationForm">
        <label class="form-field">Incoming product<input name="product" type="text" maxlength="80" placeholder="e.g. Protective Mailer — Large" required /></label>
        <div class="slot-allocation-fields">
          <label class="form-field">Category<select name="category" required><option value="Hardware">Hardware</option><option value="Packaging" selected>Packaging</option><option value="Supplies">Supplies</option><option value="Raw materials">Raw materials</option><option value="Finished goods">Finished goods</option></select></label>
          <label class="form-field">Movement speed<select name="movement" required><option value="fast">Fast-moving</option><option value="steady" selected>Steady</option><option value="slow">Slow-moving</option></select></label>
          <label class="form-field">Product weight<select name="weight" required><option value="light">Light</option><option value="standard" selected>Standard</option><option value="heavy">Heavy</option></select></label>
        </div>
        <button class="button button-primary" type="submit"><svg viewBox="0 0 24 24" fill="none"><path d="M4 19.5V4.5M4 19.5h16"/><path d="m6.5 15 4-4 3 2 5-6"/></svg>Suggest storage slots</button>
      </form>
      <div class="slot-allocation-results" id="slotAllocationResults" aria-live="polite"></div>
      <div class="table-footer"><span>Ranked by dispatch distance, rack/load fit, and category grouping.</span><span>Illustrative slots only · Verify live occupancy and safety limits.</span></div>
    </section>
    <section class="panel inventory-panel">
      <div class="panel-heading inventory-heading"><div><h2>Stock overview</h2><p>Unique QR identity, live quantity, and storage location.</p></div><label class="table-search"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/></svg><input id="inventorySearch" type="search" aria-label="Search inventory" placeholder="Search inventory..." value="${escapeHTML(query)}" /></label></div>
      <div class="table-wrap"><table><thead><tr><th>QR</th><th>SKU</th><th>PRODUCT</th><th>CATEGORY</th><th>ON HAND</th><th>REORDER POINT</th><th>LOCATION</th><th>UNIT COST</th><th>AMOUNT</th><th>STATUS</th><th></th></tr></thead><tbody id="inventoryTable"></tbody></table><div class="empty-state" id="inventoryEmpty" hidden></div></div>
      <div class="table-footer"><span id="inventoryCount"></span></div>
    </section>
    <footer class="page-footer"><span>© ${new Date().getFullYear()} Warehouse</span><span><span class="footer-status-dot"></span>All systems operational</span><span>Powered by <strong>Warehouse Intelligence</strong></span></footer>`;
  renderInventoryRows(query);
}

function renderInventoryRows(query) {
  const search = query.trim().toLowerCase();
  const visibleItems = inventoryItems.filter((item) => matchesInventorySearch(item, search));
  const table = document.getElementById("inventoryTable");
  table.innerHTML = visibleItems.map((item) => `
    <tr><td><button class="qr-mini-button" data-open-qr="${escapeHTML(item.sku)}" aria-label="Open QR for ${escapeHTML(item.name)}">${createQrMarkup(item.sku, 34)}</button></td><td class="order-id" translate="no">${escapeHTML(item.sku)}</td><td class="inventory-product" translate="no">${escapeHTML(item.name)}</td><td>${escapeHTML(item.category)}</td><td class="${item.stock <= item.reorder ? "stock-low" : ""}">${item.stock} units</td><td>${item.reorder} units</td><td><span class="location-pill" translate="no">${escapeHTML(item.location)}</span></td><td>₹${(Number(item.unitCost) || 0).toLocaleString("en-IN")}</td><td>₹${((Number(item.stock) || 0) * (Number(item.unitCost) || 0)).toLocaleString("en-IN")}</td><td><span class="status-pill status-${escapeHTML(item.statusClass)}">${escapeHTML(item.status)}</span></td><td><span class="table-actions"><button class="restock-button" data-open-qr="${escapeHTML(item.sku)}">View</button><button class="restock-button" data-edit-product="${escapeHTML(item.sku)}">Edit</button></span></td></tr>
  `).join("");
  const inventoryEmpty = document.getElementById("inventoryEmpty");
  inventoryEmpty.textContent = warehouseEmptyMessage("inventory items", search);
  inventoryEmpty.hidden = visibleItems.length > 0;
  document.getElementById("inventoryCount").innerHTML =
    `Showing <strong>${visibleItems.length}</strong> of <strong>${formatWarehouseCount(inventoryItems.length)}</strong> SKUs`;
  renderGeneratedQrCodes(table);
}

function getStorageSlotRecommendations(category, movement, weight) {
  const loadRank = { light: 1, medium: 2, heavy: 3 };
  const movementWeight = { fast: 35, steady: 20, slow: 10 }[movement];
  const weightPoints = { light: 15, standard: 25, heavy: 40 }[weight];
  return slotCandidates
    .filter((slot) => loadRank[slot.maxWeight] >= loadRank[weight])
    .map((slot) => {
      const categoryPoints = slot.category === category ? 25 : 0;
      const travelPoints = movementWeight * (4 - slot.dispatchDistance) / 4;
      const weightFitPoints = weight === "heavy"
        ? (slot.maxWeight === "heavy" ? 25 : 0) + (slot.rackLevel === 1 ? 15 : 0)
        : weight === "standard" ? 25 : 15;
      const maxScore = 25 + movementWeight + weightPoints;
      return {
        ...slot,
        score: Math.round((categoryPoints + travelPoints + weightFitPoints) / maxScore * 100),
      };
    })
    .sort((first, second) => second.score - first.score || first.location.localeCompare(second.location))
    .slice(0, 3);
}

function renderStorageSlotRecommendations(product, category, movement, weight) {
  const recommendations = getStorageSlotRecommendations(category, movement, weight);
  const results = document.getElementById("slotAllocationResults");
  const cards = recommendations.map((slot, index) => {
    const similarItem = slot.nearbySku && inventoryItems.find((item) => item.sku === slot.nearbySku);
    const reasons = [];
    if (similarItem && slot.category === category) {
      reasons.push(`Grouped near ${similarItem.name} (${similarItem.sku}) at ${similarItem.location}.`);
    }
    if (movement === "fast" && slot.dispatchDistance <= 1) {
      reasons.push("Close to packing and dispatch for faster-moving stock.");
    }
    if (weight === "heavy") {
      reasons.push(`Level ${slot.rackLevel} lower rack · ${slot.maxWeight}-load rated.`);
    } else {
      reasons.push(`${slot.maxWeight}-load rated · rack level ${slot.rackLevel}.`);
    }
    if (!reasons.length) {
      reasons.push("No matching category group in the sample map; ranked by travel distance and load fit.");
    }
    return `<article class="slot-result-card ${index === 0 ? "slot-result-best" : ""}">
      <div class="slot-result-top"><div><span class="slot-result-label">${index === 0 ? "BEST MATCH" : `OPTION ${index + 1}`}</span><h3>${escapeHTML(slot.location)}</h3><span class="slot-result-zone">${escapeHTML(slot.zone)}</span></div><strong>${slot.score}%<small> fit</small></strong></div>
      <ul>${reasons.map((reason) => `<li>${escapeHTML(reason)}</li>`).join("")}</ul>
    </article>`;
  }).join("");
  results.innerHTML = `<div class="slot-results-heading"><h3>Suggested locations for ${escapeHTML(product)}</h3><span>${recommendations.length} options</span></div><div class="slot-results-grid">${cards}</div>`;
}

function getDaysUntilExpiry(expiryDate) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((expiryDate - today) / 86400000);
}

function formatExpiryDate(expiryDate) {
  const locale = currentLanguage === "te" ? "te-IN" : currentLanguage === "hi" ? "hi-IN" : "en-IN";
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(expiryDate);
}

function getExpiryRecommendation(daysRemaining) {
  if (daysRemaining < 0) return { priority: "Hold", statusClass: "picking", action: "Quarantine; do not dispatch." };
  if (daysRemaining === 0) return { priority: "Today", statusClass: "picking", action: "Dispatch today if still saleable." };
  if (daysRemaining <= 3) return { priority: "Urgent", statusClass: "picking", action: "Dispatch first; confirm quality." };
  if (daysRemaining <= 7) return { priority: "High", statusClass: "picking", action: "Prioritize the next dispatch." };
  if (daysRemaining <= 14) return { priority: "Next", statusClass: "processing", action: "Schedule after earlier-expiry lots." };
  if (daysRemaining <= 30) return { priority: "Plan", statusClass: "processing", action: "Plan dispatch within this cycle." };
  return { priority: "Routine", statusClass: "shipped", action: "No immediate action; monitor." };
}

function renderExpiryDashboard() {
  const batchRows = expiryBatches
    .map((batch) => ({ ...batch, daysRemaining: getDaysUntilExpiry(batch.expiryDate) }))
    .sort((a, b) => {
      if (a.daysRemaining < 0 && b.daysRemaining >= 0) return 1;
      if (b.daysRemaining < 0 && a.daysRemaining >= 0) return -1;
      if (a.daysRemaining < 0 && b.daysRemaining < 0) {
        return a.daysRemaining - b.daysRemaining;
      }
      return a.daysRemaining - b.daysRemaining;
    });
  const expiredBatches = batchRows.filter((batch) => batch.daysRemaining < 0);
  const nearExpiryBatches = batchRows.filter((batch) => batch.daysRemaining >= 0 && batch.daysRemaining <= 30);
  const urgentBatches = batchRows.filter((batch) => batch.daysRemaining >= 0 && batch.daysRemaining <= 7);
  const riskValue = batchRows
    .filter((batch) => batch.daysRemaining <= 30)
    .reduce((total, batch) => total + batch.quantity * batch.unitCost, 0);
  const formatCurrency = (amount) => new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", maximumFractionDigits: 0,
  }).format(amount);
  const bandSummary = [
    { label: "Already expired", match: (days) => days < 0 },
    { label: "Expires in 0–7 days", match: (days) => days >= 0 && days <= 7 },
    { label: "Expires in 8–14 days", match: (days) => days >= 8 && days <= 14 },
    { label: "Expires in 15–30 days", match: (days) => days >= 15 && days <= 30 },
    { label: "Beyond 30 days", match: (days) => days > 30 },
  ].map((band) => {
    const batches = batchRows.filter((batch) => band.match(batch.daysRemaining));
    return {
      label: band.label,
      lots: batches.length,
      units: batches.reduce((total, batch) => total + batch.quantity, 0),
      value: batches.reduce((total, batch) => total + batch.quantity * batch.unitCost, 0),
    };
  });
  let fefoPosition = 0;
  const batchTableRows = batchRows.map((batch) => {
    const recommendation = getExpiryRecommendation(batch.daysRemaining);
    const expired = batch.daysRemaining < 0;
    const position = expired ? "—" : `#${++fefoPosition}`;
    const countdown = expired
      ? `Expired ${Math.abs(batch.daysRemaining)} day${Math.abs(batch.daysRemaining) === 1 ? "" : "s"} ago`
      : batch.daysRemaining === 0 ? "Expires today" : `${batch.daysRemaining} days left`;
    return `<tr class="${expired ? "expiry-expired-row" : ""}">
      <td class="expiry-position">${position}</td>
      <td class="order-id">${batch.lot}<small class="return-sku">${batch.sku}</small></td>
      <td class="inventory-product">${batch.product}</td>
      <td>${batch.quantity.toLocaleString()} units</td>
      <td>${formatExpiryDate(batch.expiryDate)}</td>
      <td class="${expired || batch.daysRemaining <= 7 ? "stock-low" : ""}">${countdown}</td>
      <td><span class="location-pill">${batch.location}</span></td>
      <td><span class="status-pill status-${recommendation.statusClass}">${recommendation.priority}</span><small class="expiry-action">${recommendation.action}</small></td>
    </tr>`;
  }).join("");

  pageContent.innerHTML = `
    <div class="page-title-row">
      <div><div class="eyebrow"><span class="eyebrow-line"></span>EXPIRY &amp; WASTAGE CONTROL</div><h1>Expiry &amp; Wastage</h1><p class="page-subtitle">Prioritize saleable stock by expiry date and spot value at risk before it becomes waste.</p></div>
      <div class="title-actions"><button class="button button-primary" id="expiryExport"><svg viewBox="0 0 24 24" fill="none"><path d="M12 3.5v11m0 0 4-4m-4 4-4-4M5 16v4h14v-4"/></svg>Export expiry report</button></div>
    </div>
    <div class="inventory-summary expiry-metrics">
      <article class="metric-card"><span class="metric-label">Near expiry · next 30 days</span><div class="metric-value">${nearExpiryBatches.length}</div><span class="summary-note">Lots requiring dispatch planning</span></article>
      <article class="metric-card"><span class="metric-label">Dispatch within 7 days</span><div class="metric-value">${urgentBatches.length}</div><span class="summary-note summary-warning">Ordered by earliest expiry</span></article>
      <article class="metric-card"><span class="metric-label">Expired lots</span><div class="metric-value">${expiredBatches.length}</div><span class="summary-note summary-warning">Quarantine; exclude from dispatch</span></article>
      <article class="metric-card"><span class="metric-label">Estimated wastage at risk</span><div class="metric-value expiry-value">${formatCurrency(riskValue)}</div><span class="summary-note">Expired + next 30 days at sample cost</span></article>
    </div>
    <section class="alert-banner expiry-alert-banner">
      <span class="alert-icon" aria-hidden="true">!</span>
      <span class="alert-copy"><strong>Expiry action required</strong><span>${expiredBatches.length ? `${expiredBatches.length} expired lot${expiredBatches.length === 1 ? "" : "s"} must be quarantined. ` : ""}${urgentBatches.length} saleable lot${urgentBatches.length === 1 ? "" : "s"} expire within 7 days; dispatch in FEFO order.</span></span>
    </section>
    <section class="panel expiry-fefo-panel">
      <div class="panel-heading inventory-heading"><div><h2>FEFO dispatch recommendations</h2><p>First Expired, First Out — earliest valid expiry goes first. Expired stock is held, never dispatched.</p></div><span class="live-badge"><span></span>SAMPLE LOTS</span></div>
      <div class="table-wrap"><table class="expiry-table"><thead><tr><th>FEFO</th><th>LOT / SKU</th><th>PRODUCT</th><th>QUANTITY</th><th>EXPIRY DATE</th><th>COUNTDOWN</th><th>LOCATION</th><th>RECOMMENDATION</th></tr></thead><tbody>${batchTableRows}</tbody></table></div>
      <div class="table-footer"><span>Sorted by expiry date · ${batchRows.length} illustrative lots</span><span>Check package condition and local food-safety rules before dispatch.</span></div>
    </section>
    <section class="panel expiry-report-panel">
      <div class="panel-heading inventory-heading"><div><h2>Estimated wastage report</h2><p>Sample current cost for expired or unsold lots expiring in the next 30 days.</p></div></div>
      <div class="table-wrap"><table><thead><tr><th>EXPIRY WINDOW</th><th>LOTS</th><th>UNITS</th><th>ESTIMATED VALUE</th><th>RECOMMENDED ACTION</th></tr></thead><tbody>
        ${bandSummary.map((band) => `<tr><td class="inventory-product">${band.label}</td><td>${band.lots}</td><td>${band.units.toLocaleString()}</td><td>${formatCurrency(band.value)}</td><td>${band.label === "Already expired" ? "Quarantine and record actual loss" : band.label === "Beyond 30 days" ? "Monitor; excluded from at-risk estimate" : "Dispatch by FEFO; value is preventable risk"}</td></tr>`).join("")}
      </tbody></table></div>
      <div class="report-disclaimer">Illustrative rule-based estimate = lot units × sample unit cost for expired and ≤30-day lots. It is not an AI forecast or accounting valuation; replace demo lots with verified batch, date, and cost data.</div>
    </section>
    <footer class="page-footer"><span>© ${new Date().getFullYear()} Warehouse</span><span><span class="footer-status-dot"></span>Sample workspace · Demo data</span><span>FEFO applied to valid, saleable lots only</span></footer>`;
}

function renderGlobalSearchResults(query) {
  const resultsPanel = document.getElementById("globalSearchResults");
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) {
    resultsPanel.hidden = true;
    resultsPanel.innerHTML = "";
    return;
  }

  const matches = [
    ...inventoryItems
      .filter((item) => matchesInventorySearch(item, normalizedQuery))
      .slice(0, 5)
      .map((item) => ({
        page: "Inventory",
        title: `${item.sku} · ${item.name}`,
        details: `${item.category} · ${item.stock} units · ${item.status}`,
      })),
    ...orders
      .filter((order) => matchesOrderSearch(order, normalizedQuery))
      .slice(0, 5)
      .map((order) => ({
        page: "Orders",
        title: `${order.id} · ${order.customer}`,
        details: `${order.status} · ${order.priority} priority · ${order.items} items`,
      })),
  ];

  resultsPanel.innerHTML = matches.length
    ? matches.map((match) => `
      <button class="global-search-result" type="button" data-global-search-page="${match.page}" data-global-search-query="${escapeHTML(query.trim())}">
        <span><strong>${escapeHTML(match.title)}</strong><small>${escapeHTML(match.details)}</small></span>
        <span class="global-search-category">${match.page}</span>
      </button>
    `).join("")
    : '<div class="global-search-empty">No inventory or order matches found.</div>';
  resultsPanel.hidden = false;
}

function setSearchOpen(isOpen, focusInput = false) {
  searchBox.classList.toggle("is-open", isOpen);
  searchToggle.setAttribute("aria-expanded", String(isOpen));
  searchToggle.setAttribute("aria-label", isOpen ? "Close search" : "Open search");
  if (!isOpen) {
    document.getElementById("globalSearchResults").hidden = true;
    searchInput.blur();
  } else if (focusInput) {
    searchInput.focus();
  }
}

function setNotificationsOpen(isOpen) {
  notificationPanel.hidden = !isOpen;
  notificationButton.setAttribute("aria-expanded", String(isOpen));
}

function updateNotificationCount() {
  const unreadCount = notificationPanel.querySelectorAll(".notification-item.unread:not([hidden])").length;
  const count = notificationButton.querySelector(".notification-count");
  count.textContent = unreadCount;
  count.hidden = unreadCount === 0;
  notificationButton.setAttribute(
    "aria-label",
    unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications, all read",
  );
  document.getElementById("markNotificationsRead").disabled = unreadCount === 0;
}

function updateInventoryAlerts() {
  const count = countLowStock();
  const badge = document.getElementById("inventoryAlertCount");
  if (badge) {
    badge.textContent = count.toLocaleString();
    badge.hidden = count === 0;
  }
  const alert = notificationPanel.querySelector('[data-notification-page="Inventory"]');
  alert.hidden = count === 0;
  alert.querySelector(".notification-item-copy > span").textContent =
    count === 1 ? "1 product is at or below its reorder point." : `${count} products are at or below their reorder point.`;
  alert.querySelector(".notification-item-copy > small").textContent =
    `Inventory · ${warehouseDataState === "sample" ? "Sample data" : currentDistrict}`;
  updateNotificationCount();
}

function renderOrdersPage(query = "") {
  pageContent.innerHTML = `
    <div class="page-title-row">
      <div><div class="eyebrow"><span class="eyebrow-line"></span>FULFILLMENT QUEUE</div><h1>Order management</h1><p class="page-subtitle">Track active orders from picking through delivery.</p></div>
      <button class="button button-primary" id="ordersNewButton" ${warehouseDataState === "ready" ? "" : "disabled"}><svg viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14"/></svg>New order</button>
    </div>
    <section class="panel orders-panel">
      <div class="panel-heading orders-heading"><div><h2>Order queue</h2><p>${escapeHTML(currentDistrict)}, Telangana</p></div></div>
      <div class="table-wrap"><table><thead><tr><th>ORDER ID</th><th>CUSTOMER</th><th>ITEMS</th><th>STATUS</th><th>PRIORITY</th><th>LAST UPDATED</th></tr></thead><tbody id="ordersTable"></tbody></table><div class="empty-state" id="ordersEmpty" hidden></div></div>
      <div class="table-footer"><span id="ordersCount"></span></div>
    </section>
    <footer class="page-footer"><span>© ${new Date().getFullYear()} Warehouse</span><span><span class="footer-status-dot"></span>All systems operational</span><span>Powered by <strong>Warehouse Intelligence</strong></span></footer>`;
  renderOrders(query);
}

function renderLogistics(optimized = routesOptimized) {
  const displayedRoutes = optimized
    ? [...deliveryRoutes].sort((first, second) => first.stops - second.stops)
    : deliveryRoutes;
  const plannedEtas = ["10:35 AM", "11:02 AM", "11:26 AM", "11:48 AM"];
  pageContent.innerHTML = `
    <div class="page-title-row">
      <div><div class="eyebrow"><span class="eyebrow-line"></span>DELIVERY OPERATIONS</div><h1>Logistics &amp; route optimization</h1><p class="page-subtitle">Monitor delivery progress, vehicle availability, and route efficiency.</p></div>
      <button class="button button-primary" id="optimizeRoutes"><svg viewBox="0 0 20 20" fill="none"><path d="M10 2.5v15M2.5 10h15M4.7 4.7l10.6 10.6m0-10.6L4.7 15.3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>Optimize routes</button>
    </div>
    <div class="inventory-summary logistics-summary">
      <article class="metric-card"><span class="metric-label">Active routes</span><div class="metric-value">48</div><span class="summary-note">Across the region</span></article>
      <article class="metric-card"><span class="metric-label">On-time delivery</span><div class="metric-value">96.8%</div><span class="summary-note">Above 95% target</span></article>
      <article class="metric-card"><span class="metric-label">Routes in sample plan</span><div class="metric-value">4</div><span class="summary-note">${optimized ? "Sorted by ascending stop count" : "Illustrative assignments"}</span></article>
    </div>
    ${optimized ? '<div class="alert-banner route-success"><span class="alert-icon">✓</span><span class="alert-copy"><strong>Sample routes prioritized by stop count</strong><span>Illustrative ETAs only; road distances, traffic, and GPS are not connected.</span></span></div>' : ""}
    <section class="panel inventory-panel">
      <div class="panel-heading inventory-heading"><div><h2>Active deliveries</h2><p>Illustrative route assignments · connect GPS to enable live tracking.</p></div><span class="demo-live-pill"><i></i>SIMULATED</span></div>
      <div class="table-wrap"><table><thead><tr><th>ROUTE</th><th>${optimized ? "SUGGESTED ORDER" : "DESTINATION"}</th>${optimized ? "<th>DESTINATION</th>" : ""}<th>VEHICLE / DRIVER</th><th>STOPS</th><th>ETA</th><th>FUEL</th><th>STATUS</th></tr></thead><tbody>${displayedRoutes.map((route, index) => `
        <tr><td class="order-id">${route.id}</td>${optimized ? `<td>${index + 1}</td><td class="inventory-product">${escapeHTML(route.destination)}</td>` : `<td class="inventory-product">${escapeHTML(route.destination)}</td>`}<td>${escapeHTML(route.vehicle)} · ${escapeHTML(route.driver)}</td><td>${route.stops} stops</td><td>${optimized ? plannedEtas[index] : route.eta}</td><td><span class="${route.fuel === "38%" ? "stock-low" : ""}">${route.fuel}</span></td><td><span class="status-pill status-${route.statusClass}">${optimized && route.status === "Delayed" ? "Re-planned" : route.status}</span></td></tr>
      `).join("")}</tbody></table></div>
      <div class="table-footer"><span>Showing <strong>4</strong> sample routes · <strong>14</strong> vehicles available</span><span>GPS and telematics integrations not connected</span></div>
    </section>
    <footer class="page-footer"><span>© ${new Date().getFullYear()} Warehouse</span><span><span class="footer-status-dot"></span>All systems operational</span><span>Powered by <strong>Warehouse Intelligence</strong></span></footer>`;
}

function renderForecasts() {
  const forecast = [
    { day: "Sat", value: 58 }, { day: "Sun", value: 39 }, { day: "Mon", value: 73 },
    { day: "Tue", value: 65 }, { day: "Wed", value: 88 }, { day: "Thu", value: 77 }, { day: "Fri", value: 100 },
  ];
  pageContent.innerHTML = `
    <div class="page-title-row">
      <div><div class="eyebrow"><span class="eyebrow-line"></span>DEMAND INTELLIGENCE · SAMPLE MODEL</div><h1>AI demand forecasting</h1><p class="page-subtitle">Explore illustrative demand projections and plan inventory ahead.</p></div>
      <button class="date-filter"><svg viewBox="0 0 24 24" fill="none"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M7.5 3v4M16.5 3v4M3.5 9.5h17"/></svg>Next 7 days</button>
    </div>
    <div class="inventory-summary">
      <article class="metric-card"><span class="metric-label">Forecasted orders</span><div class="metric-value">9,640</div><span class="summary-note summary-positive">↑ 13.5% vs. last week</span></article>
      <article class="metric-card"><span class="metric-label">Forecast confidence</span><div class="metric-value">92%</div><span class="summary-note">Based on recent demand</span></article>
      <article class="metric-card"><span class="metric-label">Demand spike expected</span><div class="metric-value">Friday</div><span class="summary-note">Plan labor and stock ahead</span></article>
    </div>
    <div class="dashboard-grid forecast-grid">
      <section class="panel forecast-panel"><div class="panel-heading"><div><h2>Weekly demand outlook</h2><p>Expected order volume by day</p></div><span class="ai-label">AI FORECAST</span></div>
        <div class="forecast-chart">${forecast.map((day) => `<div class="forecast-column"><span class="forecast-value">${(day.value * 32).toLocaleString()}</span><div class="forecast-bar-wrap"><i class="${day.value === 100 ? "forecast-highlight" : ""}" style="height:${day.value}%"></i></div><span class="forecast-day">${day.day}</span></div>`).join("")}</div>
        <div class="forecast-note"><span class="footer-status-dot"></span>Demand is expected to peak Friday. Consider scheduling additional picking capacity.</div>
      </section>
      <section class="panel forecast-recommendation"><div class="panel-heading"><div><div class="panel-title-row"><h2>Planning suggestions</h2><span class="ai-label">SMART</span></div><p>Recommendations based on forecasted demand</p></div></div>
        <div class="recommendation-item"><span class="recommendation-number">01</span><div><strong>Replenish packaging supplies</strong><p>Projected demand may put 2 packaging SKUs below their reorder point.</p></div></div>
        <div class="recommendation-item"><span class="recommendation-number">02</span><div><strong>Prepare for Friday's volume</strong><p>Forecast is 24% higher than your typical Friday order volume.</p></div></div>
        <div class="recommendation-item"><span class="recommendation-number">03</span><div><strong>Maintain current staffing midweek</strong><p>Wednesday and Thursday volumes are expected to remain steady.</p></div></div>
      </section>
    </div>
    <footer class="page-footer"><span>© ${new Date().getFullYear()} Warehouse</span><span><span class="footer-status-dot"></span>Forecast refreshed today</span><span>Powered by <strong>Warehouse Intelligence</strong></span></footer>`;
}

function renderDashboard(query = "") {
  const inventoryValue = calculateInventoryValue();
  const dateLocale = currentLanguage === "te" ? "te-IN" : currentLanguage === "hi" ? "hi-IN" : "en-IN";
  const date = new Intl.DateTimeFormat(dateLocale, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date());
  const categories = [
    { name: "Packaging", value: "36%", color: "var(--chart-purple)" },
    { name: "Hardware", value: "28%", color: "var(--chart-blue)" },
    { name: "Raw materials", value: "22%", color: "var(--chart-teal)" },
    { name: "Finished goods", value: "14%", color: "var(--chart-amber)" },
  ];
  const statuses = [
    { name: "Pending", value: "86", color: "var(--chart-amber)" },
    { name: "Processing", value: "442", color: "var(--chart-blue)" },
    { name: "In transit", value: "430", color: "var(--chart-purple)" },
    { name: "Delivered", value: "326", color: "var(--chart-teal)" },
  ];
  const dailyOrders = [
    { day: "Mon", value: 840 }, { day: "Tue", value: 1120 }, { day: "Wed", value: 960 },
    { day: "Thu", value: 1390 }, { day: "Fri", value: 1210 }, { day: "Sat", value: 1570 }, { day: "Sun", value: 1284 },
  ];
  const dailyPoints = dailyOrders.map((point, index) => {
    const x = 20 + index * 83;
    const y = 154 - (point.value / 1800) * 124;
    return { ...point, x, y };
  });
  const linePoints = dailyPoints.map(({ x, y }) => `${x},${y}`).join(" ");
  const areaPoints = `20,154 ${linePoints} 518,154`;
  const monthlyMetrics = [
    { month: "Jun", fulfillment: 74, delivery: 66, utilization: 58 },
    { month: "Jul", fulfillment: 81, delivery: 73, utilization: 64 },
    { month: "Aug", fulfillment: 77, delivery: 70, utilization: 69 },
    { month: "Sep", fulfillment: 87, delivery: 82, utilization: 73 },
    { month: "Oct", fulfillment: 83, delivery: 78, utilization: 79 },
    { month: "Nov", fulfillment: 94, delivery: 89, utilization: 82 },
  ];
  const lowStock = countLowStock();

  pageContent.innerHTML = `
    <div class="page-title-row dashboard-title">
      <div><div class="eyebrow"><span class="eyebrow-line"></span>${escapeHTML(date)} <span class="demo-chip">SAMPLE WORKSPACE</span></div><h1>Warehouse overview</h1><p class="page-subtitle">A clear view of inventory, fulfillment, and fleet performance across ${escapeHTML(currentDistrict)}, Telangana.</p></div>
      <div class="title-actions"><button class="button button-secondary" id="exportButton" ${hasWarehouseData() ? "" : "disabled"}><svg viewBox="0 0 24 24" fill="none"><path d="M12 3.5v11m0 0 4-4m-4 4-4-4M5 16v4h14v-4"/></svg>Export report</button><button class="button button-primary" id="createOrderButton" ${warehouseDataState === "ready" ? "" : "disabled"}><svg viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14"/></svg>New order</button></div>
    </div>
    <div class="section-heading dashboard-section-heading"><div><h2>Operational snapshot</h2><p>District inventory and fulfillment · Sample performance figures</p></div></div>
    <div class="metrics-grid enterprise-metrics">
      <button class="metric-card kpi-card" data-goto="Inventory"><span class="kpi-top"><span class="metric-label">Total products</span><span class="metric-icon icon-violet"><svg viewBox="0 0 24 24" fill="none"><path d="m12 3 8.5 4.5v9L12 21l-8.5-4.5v-9L12 3Z"/><path d="m3.8 7.7 8.2 4.6 8.2-4.6M12 12.5V21"/></svg></span></span><strong class="metric-value">${formatWarehouseCount(inventoryItems.length)}</strong><span class="kpi-bottom">SKUs in this district</span></button>
      <button class="metric-card kpi-card" data-goto="Inventory"><span class="kpi-top"><span class="metric-label">Total inventory value</span><span class="metric-icon icon-green currency-icon" aria-hidden="true">₹</span></span><strong class="metric-value" title="₹${Math.round(inventoryValue).toLocaleString("en-IN")}">${formatInventoryValue(inventoryValue)}</strong><span class="kpi-bottom">Calculated from stock and unit cost</span></button>
      <button class="metric-card kpi-card" data-goto="Orders"><span class="kpi-top"><span class="metric-label">Total orders</span><span class="metric-icon icon-blue"><svg viewBox="0 0 24 24" fill="none"><path d="M6 4.5h12a1.5 1.5 0 0 1 1.5 1.5v13.5H4.5V6A1.5 1.5 0 0 1 6 4.5Z"/><path d="M8 3v3M16 3v3M4.5 9.5h15M8 13h3M8 16.5h6"/></svg></span></span><strong class="metric-value">${formatWarehouseCount(orders.length)}</strong><span class="kpi-bottom">Orders in this district</span></button>
      <button class="metric-card kpi-card" data-goto="Orders"><span class="kpi-top"><span class="metric-label">Pending orders</span><span class="metric-icon icon-orange"><svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/></svg></span></span><strong class="metric-value">${formatWarehouseCount(countPendingOrders())}</strong><span class="kpi-bottom">Awaiting shipment</span></button>
      <button class="metric-card kpi-card" data-goto="Logistics"><span class="kpi-top"><span class="metric-label">Completed deliveries</span><span class="metric-icon icon-green"><svg viewBox="0 0 24 24" fill="none"><path d="M3 6.5h11.5v11H3zM14.5 10h4l2.5 3v4.5h-6.5z"/><circle cx="7.5" cy="18" r="2"/><circle cx="18" cy="18" r="2"/><path d="m8 11 2.3 2.3L15 9"/></svg></span></span><strong class="metric-value">326</strong><span class="kpi-bottom"><span class="trend-positive">↑ 8.4%</span><span>today</span></span></button>
      <button class="metric-card kpi-card" data-goto="Inventory"><span class="kpi-top"><span class="metric-label">Low stock products</span><span class="metric-icon icon-red"><svg viewBox="0 0 24 24" fill="none"><path d="M12 3.5 21 20H3l9-16.5Z"/><path d="M12 9v4.5m0 3h.01"/></svg></span></span><strong class="metric-value">${formatWarehouseCount(lowStock)}</strong><span class="kpi-bottom">At or below reorder point</span></button>
      <button class="metric-card kpi-card" data-goto="IoT"><span class="kpi-top"><span class="metric-label">Warehouse utilization</span><span class="metric-icon icon-blue"><svg viewBox="0 0 24 24" fill="none"><path d="M4 20V8l8-5 8 5v12H4Z"/><path d="M8 20v-7h8v7M4 9l8 5 8-5"/></svg></span></span><strong class="metric-value">82.4<span class="unit-percent">%</span></strong><span class="kpi-bottom"><span class="trend-positive">Optimal range</span><span>capacity used</span></span></button>
      <button class="metric-card kpi-card" data-goto="Logistics"><span class="kpi-top"><span class="metric-label">Delayed shipments</span><span class="metric-icon icon-red"><svg viewBox="0 0 24 24" fill="none"><path d="M3 6.5h11.5v11H3zM14.5 10h4l2.5 3v4.5h-6.5z"/><circle cx="7.5" cy="18" r="2"/><circle cx="18" cy="18" r="2"/><path d="M18 7v3m0 2h.01"/></svg></span></span><strong class="metric-value">08</strong><span class="kpi-bottom"><span class="trend-negative">3 require action</span><span>of 48 active routes</span></span></button>
    </div>
    <div class="chart-grid dashboard-charts">
      <section class="panel chart-panel"><div class="panel-heading"><div><div class="panel-title-row"><h2>Daily orders</h2><span class="live-badge"><span></span>DEMO</span></div><p>Order volume across the last 7 days</p></div><span class="chart-period-label">This week</span></div>
        <div class="line-chart-summary"><strong>8,374</strong><span class="trend-positive">↑ 12.5%</span><span>vs. previous week</span></div>
        <div class="enterprise-line-chart"><div class="line-axis"><span>1,800</span><span>1,350</span><span>900</span><span>450</span><span>0</span></div><div class="line-chart-plot"><div class="line-chart-grid"><i></i><i></i><i></i><i></i><i></i></div><svg viewBox="0 0 540 170" preserveAspectRatio="none" role="img" aria-label="Daily order volume line chart">${dailyPoints.map(({ x }) => `<line x1="${x}" x2="${x}" y1="12" y2="154" class="chart-guide"/>`).join("")}<polygon points="${areaPoints}" class="line-chart-area"/><polyline points="${linePoints}" class="line-chart-stroke"/>${dailyPoints.map(({ x, y, day, value }) => `<circle cx="${x}" cy="${y}" r="4" class="line-chart-point"><title>${day}: ${value.toLocaleString()} orders</title></circle>`).join("")}</svg><div class="line-axis-days">${dailyOrders.map(({ day }) => `<span>${day}</span>`).join("")}</div></div></div>
      </section>
      <section class="panel chart-panel"><div class="panel-heading"><div><h2>Inventory by category</h2><p>Sample product mix</p></div><button class="text-action" data-goto="Inventory">Inventory <span>→</span></button></div>
        <div class="donut-content"><div class="donut-chart category-donut" role="img" aria-label="Inventory by category distribution"><div class="donut-center"><strong>${formatWarehouseCount(inventoryItems.length)}</strong><span>products</span></div></div><div class="chart-legend-list">${categories.map((category) => `<div><span class="legend-label"><i style="--legend-color:${category.color}"></i>${category.name}</span><strong>${category.value}</strong></div>`).join("")}</div></div>
      </section>
      <section class="panel chart-panel"><div class="panel-heading"><div><h2>Order status distribution</h2><p>Sample distribution across orders</p></div><span class="chart-period-label">1,284 orders</span></div>
        <div class="donut-content"><div class="donut-chart status-donut" role="img" aria-label="Order status distribution: 86 pending, 442 processing, 430 in transit, 326 delivered"><div class="donut-center"><strong>1,284</strong><span>total orders</span></div></div><div class="chart-legend-list">${statuses.map((status) => `<div><span class="legend-label"><i style="--legend-color:${status.color}"></i>${status.name}</span><strong>${status.value}</strong></div>`).join("")}</div></div>
      </section>
      <section class="panel chart-panel"><div class="panel-heading"><div><h2>Monthly warehouse performance</h2><p>Fulfillment, delivery, and space utilization</p></div><span class="chart-period-label">Last 6 months</span></div>
        <div class="bar-chart-legend"><span><i class="legend-purple"></i>Fulfillment</span><span><i class="legend-teal"></i>On-time delivery</span><span><i class="legend-amber"></i>Utilization</span></div><div class="grouped-bar-chart">${monthlyMetrics.map((month) => `<div class="bar-group"><div class="bar-set"><i class="bar-purple" style="--bar-height:${month.fulfillment}%"><span>${month.fulfillment}%</span></i><i class="bar-teal" style="--bar-height:${month.delivery}%"><span>${month.delivery}%</span></i><i class="bar-amber" style="--bar-height:${month.utilization}%"><span>${month.utilization}%</span></i></div><span>${month.month}</span></div>`).join("")}</div>
      </section>
    </div>
    <section class="dashboard-logistics">
      <section class="panel live-tracking-panel"><div class="panel-heading tracking-heading"><div><div class="panel-title-row"><h2>Live delivery tracking</h2><span class="demo-live-pill"><i></i>SIMULATED LIVE</span></div><p>Delivery locations and ETAs · Telangana region</p></div><button class="text-action" data-goto="Logistics">Fleet overview <span>→</span></button></div>
        <div class="tracking-map"><svg viewBox="0 0 780 230" preserveAspectRatio="none" role="img" aria-label="Illustrative Telangana delivery route map"><path class="map-river" d="M524 0c-13 37 18 42 3 71s12 35-1 67 9 44-7 92"/><path class="map-road road-main" d="M-10 196 180 134 294 175 423 104 571 136 790 53M82 0l106 230M235-10l73 250M428-10l-18 252M650-10l-55 252M-10 65l800 116M-10 122l800-76M130 0l-30 230M520 0l75 230"/><path class="map-road road-secondary" d="m15 164 221-92 126 36 103-71 130 34 134-43M36 95l176 81 173-51 115 56 196-75"/></svg><span class="map-place place-a">TELANGANA</span><span class="map-place place-b">${currentDistrict.toUpperCase()}</span><span class="map-place place-c">${deliveryRoutes[1].destination.toUpperCase()}</span><span class="map-place place-d">${deliveryRoutes[2].destination.toUpperCase()}</span><span class="route-line route-one"></span><span class="route-line route-two"></span><span class="route-line route-three"></span><span class="map-pin pin-one"><i>1</i></span><span class="map-pin pin-two"><i>2</i></span><span class="map-pin pin-three"><i>3</i></span><span class="map-pin pin-four"><i>4</i></span><span class="map-legend"><i></i>3 sample routes</span><span class="map-demo-note">Illustrative map · Connect a GPS provider for live locations</span></div>
        <div class="delivery-cards">${deliveryRoutes.slice(0, 3).map((route, index) => `<article class="delivery-card"><span class="delivery-truck">${index === 2 ? "●" : "↗"}</span><span class="delivery-info"><strong>${route.id} <span>${route.destination}</span></strong><small>${route.driver} · ${index === 1 ? "5 stops remaining" : `${route.stops - 3} stops remaining`}</small></span><span class="delivery-eta"><strong>${index === 0 ? "12 min" : index === 1 ? "28 min" : "41 min"}</strong><small>ETA</small></span><span class="status-pill ${index === 2 ? "status-picking" : "status-shipped"}">${index === 2 ? "Loading" : "On time"}</span></article>`).join("")}</div>
      </section>
      <aside class="operations-stack">
        <section class="panel vehicle-panel"><div class="panel-heading"><div><h2>Fleet &amp; fuel</h2><p>Vehicle readiness today</p></div><button class="text-action" data-goto="Logistics">View fleet <span>→</span></button></div><div class="fleet-stats"><div><strong>18</strong><span>Total vehicles</span></div><div><strong>14</strong><span>Available</span></div><div><strong class="fleet-maintenance">04</strong><span>On route / service</span></div></div><div class="fuel-usage"><span><span>Fuel consumption</span><strong>284 <small>L today</small></strong></span><div class="fuel-track"><i></i></div><small>68% of daily fleet budget · 6.4 km/L average</small></div></section>
        <section class="panel delay-panel"><div class="panel-heading"><div><div class="panel-title-row"><h2>Shipment alerts</h2><span class="alert-count">8</span></div><p>3 shipments need immediate attention</p></div></div><div class="delay-alert"><span class="delay-indicator"></span><span><strong>ORD-7814 · 24 min delayed</strong><small>Traffic congestion · Outer Ring Road</small></span><button aria-label="View route ORD-7814" data-goto="Logistics">→</button></div><div class="delay-alert"><span class="delay-indicator"></span><span><strong>ORD-7798 · 17 min delayed</strong><small>Traffic conditions · ${currentDistrict}</small></span><button aria-label="View route ORD-7798" data-goto="Logistics">→</button></div></section>
      </aside>
    </section>
    <section class="panel orders-panel dashboard-orders">
      <div class="panel-heading orders-heading"><div><h2>Recent orders</h2><p>Latest activity from the fulfillment queue</p></div><button class="text-action" data-goto="Orders">View all orders <span>→</span></button></div>
      <div class="table-wrap"><table><thead><tr><th>ORDER ID</th><th>CUSTOMER</th><th>ITEMS</th><th>STATUS</th><th>PRIORITY</th><th>LAST UPDATED</th></tr></thead><tbody id="ordersTable"></tbody></table><div class="empty-state" id="ordersEmpty" hidden></div></div>
      <div class="table-footer"><span id="ordersCount"></span></div>
    </section>
    <footer class="page-footer"><span>© ${new Date().getFullYear()} Warehouse</span><span><span class="footer-status-dot"></span>Sample workspace · Demo data</span><span>Last refreshed just now</span></footer>`;
  renderOrders(query);
}

const sensors = [
  { id: "TMP-01", name: "Temperature", zone: "Cold storage", value: "4.2 °C", status: "Normal", className: "shipped" },
  { id: "HUM-02", name: "Humidity", zone: "Packaging", value: "58 %", status: "Normal", className: "shipped" },
  { id: "OCC-04", name: "Occupancy", zone: "Picking floor", value: "87 %", status: "Attention", className: "picking" },
  { id: "VIB-07", name: "Vibration", zone: "Outbound conveyor 2", value: "Elevated", status: "Alert", className: "packed" },
  { id: "TMP-05", name: "Temperature", zone: "Receiving", value: "21.4 °C", status: "Normal", className: "shipped" },
  { id: "DOOR-03", name: "Door contact", zone: "Loading dock", value: "Closed", status: "Normal", className: "shipped" },
  { id: "WT-RET-01", name: "Return verification scale", zone: "Returns inspection", value: "Connected · simulated", status: "Normal", className: "shipped" },
];
const acknowledgedIoTAlerts = new Set();
const returnWeightChecks = [
  { id: "RET-2408", sku: "SKU-4829", product: "Wireless Barcode Scanner", expectedKg: 1.2, measuredKg: 1.19 },
  { id: "RET-2407", sku: "SKU-1093", product: "Thermal Shipping Labels", expectedKg: 0.85, measuredKg: 0.63 },
  { id: "RET-2406", sku: "SKU-7301", product: "Protective Mailer — Medium", expectedKg: 0.42, measuredKg: 0.45 },
];

function renderIoT() {
  const activeAlerts = sensors.filter((sensor) => sensor.status !== "Normal" && !acknowledgedIoTAlerts.has(sensor.id)).length;
  const returnChecks = returnWeightChecks.map((item) => ({
    ...item,
    varianceKg: Number((item.measuredKg - item.expectedKg).toFixed(2)),
    matches: Math.abs(item.measuredKg - item.expectedKg) <= 0.05,
  }));
  const needsReview = returnChecks.filter((item) => !item.matches).length;
  pageContent.innerHTML = `
    <div class="page-title-row"><div><div class="eyebrow"><span class="eyebrow-line"></span>CONNECTED OPERATIONS · DEMO SENSORS</div><h1>IoT monitoring</h1><p class="page-subtitle">A sample view of warehouse conditions and connected equipment. No physical devices are connected.</p></div><span class="demo-live-pill"><i></i>SIMULATED FEED</span></div>
    <div class="inventory-summary iot-summary">
      <article class="metric-card"><span class="metric-label">Connected sensors</span><div class="metric-value">24 <span>/ 26 registered</span></div><span class="summary-note">Sample device registry</span></article>
      <article class="metric-card"><span class="metric-label">Sensors online</span><div class="metric-value">22</div><span class="summary-note summary-positive">84% reporting normally</span></article>
      <article class="metric-card"><span class="metric-label">Active alerts</span><div class="metric-value">${activeAlerts}</div><span class="summary-note ${activeAlerts ? "summary-warning" : "summary-positive"}">${activeAlerts ? "Review simulated alerts" : "All alerts acknowledged"}</span></article>
    </div>
    <div class="iot-content-grid">
      <section class="panel iot-floor-panel"><div class="panel-heading inventory-heading"><div><h2>Warehouse zone overview</h2><p>Illustrative floor map · select a zone to inspect readings.</p></div><span class="demo-live-pill"><i></i>SAMPLE DATA</span></div><div class="warehouse-floor">
        <button class="floor-zone zone-receiving" data-zone="Receiving"><span>A</span><strong>Receiving</strong><small>4 sensors · Normal</small></button>
        <button class="floor-zone zone-storage" data-zone="Storage"><span>B</span><strong>Storage &amp; cold chain</strong><small>8 sensors · Normal</small></button>
        <button class="floor-zone zone-picking" data-zone="Picking"><span>C</span><strong>Picking floor</strong><small>6 sensors · Occupancy 87%</small><i class="zone-alert-dot"></i></button>
        <button class="floor-zone zone-packing" data-zone="Packaging"><span>D</span><strong>Packing &amp; sortation</strong><small>4 sensors · Conveyor alert</small><i class="zone-alert-dot"></i></button>
        <button class="floor-zone zone-outbound" data-zone="Outbound"><span>E</span><strong>Outbound / loading</strong><small>4 sensors · 3 bays active</small></button>
        <div class="floor-aisle aisle-one"></div><div class="floor-aisle aisle-two"></div><span class="floor-scale">Illustrative floor plan · Not to scale</span>
      </div></section>
      <section class="panel iot-alerts-panel"><div class="panel-heading inventory-heading"><div><h2>Device alerts</h2><p>${activeAlerts} items need review</p></div><span class="alert-count">${activeAlerts}</span></div>
        ${sensors.filter((sensor) => sensor.status !== "Normal").map((sensor) => `<article class="sensor-alert ${acknowledgedIoTAlerts.has(sensor.id) ? "sensor-acknowledged" : ""}"><span class="sensor-alert-icon">${sensor.id.slice(0, 3)}</span><div><strong>${sensor.name} · ${sensor.zone}</strong><p>${sensor.id} · ${sensor.value} · ${sensor.status === "Alert" ? "Outside expected range" : "Approaching capacity"}</p></div><button data-ack-sensor="${sensor.id}">${acknowledgedIoTAlerts.has(sensor.id) ? "Acknowledged" : "Acknowledge"}</button></article>`).join("") || '<p class="iot-no-alerts">No unacknowledged sensor alerts.</p>'}
        <div class="iot-integration-note"><strong>Connect your devices</strong><span>Live readings require a supported MQTT, Modbus, or IoT platform integration.</span><button class="text-action" data-iot-connect>View integration options <span>→</span></button></div>
      </section>
    </div>
    <section class="panel return-weights-panel">
      <div class="panel-heading inventory-heading">
        <div><h2>Return weight verification</h2><p>Check returned damaged items against expected return weights.</p></div>
        <span class="demo-live-pill"><i></i>SIMULATED SCALE</span>
      </div>
      <div class="return-scale-summary">
        <div><span class="return-scale-icon" aria-hidden="true">⚖</span><span><strong>WT-RET-01 · Return inspection scale</strong><small>Scale device · Connected in demo mode</small></span></div>
        <span class="return-tolerance">Tolerance ±0.05 kg</span>
      </div>
      <div class="return-weight-stats">
        <article><span>Returns weighed</span><strong>${returnChecks.length}</strong></article>
        <article><span>Weight matches</span><strong>${returnChecks.length - needsReview}</strong></article>
        <article class="${needsReview ? "return-review-stat" : ""}"><span>Needs review</span><strong>${needsReview}</strong></article>
      </div>
      <div class="table-wrap"><table><thead><tr><th>RETURN ID</th><th>RETURNED ITEM</th><th>CONDITION</th><th>EXPECTED</th><th>MEASURED</th><th>VARIANCE</th><th>WEIGHT CHECK</th></tr></thead><tbody>
        ${returnChecks.map((item) => `<tr><td class="order-id">${item.id}</td><td><span class="inventory-product">${item.product}</span><small class="return-sku">${item.sku}</small></td><td><span class="status-pill status-picking">Damaged</span></td><td>${item.expectedKg.toFixed(2)} kg</td><td>${item.measuredKg.toFixed(2)} kg</td><td>${item.varianceKg > 0 ? "+" : ""}${item.varianceKg.toFixed(2)} kg</td><td><span class="status-pill ${item.matches ? "status-shipped" : "status-picking"}">${item.matches ? "Match" : "Review"}</span></td></tr>`).join("")}
      </tbody></table></div>
      <p class="return-weight-note">Sample weights only · Connect a calibrated scale and returns system for real checks.</p>
    </section>
    <section class="panel inventory-panel"><div class="panel-heading inventory-heading"><div><h2>Sensor registry</h2><p>Sample device readings · Last simulated sync: just now</p></div><button class="button button-secondary" data-iot-refresh>Refresh sample</button></div><div class="table-wrap"><table><thead><tr><th>DEVICE</th><th>SENSOR TYPE</th><th>ZONE</th><th>READING</th><th>STATUS</th><th>LAST SYNC</th></tr></thead><tbody>${sensors.map((sensor) => `<tr><td class="order-id">${sensor.id}</td><td class="inventory-product">${sensor.name}</td><td>${sensor.zone}</td><td>${sensor.value}</td><td><span class="status-pill status-${sensor.className}">${sensor.status}</span></td><td>Just now · demo</td></tr>`).join("")}</tbody></table></div></section>
    <footer class="page-footer"><span>© ${new Date().getFullYear()} Warehouse</span><span><span class="footer-status-dot"></span>Simulation mode · Not connected to physical devices</span><span>IoT data is illustrative</span></footer>`;
}

function renderReports() {
  const inventoryValue = calculateInventoryValue();
  const performance = [
    { month: "Jun", fulfillment: 74, delivery: 66, utilization: 58 },
    { month: "Jul", fulfillment: 81, delivery: 73, utilization: 64 },
    { month: "Aug", fulfillment: 77, delivery: 70, utilization: 69 },
    { month: "Sep", fulfillment: 87, delivery: 82, utilization: 73 },
    { month: "Oct", fulfillment: 83, delivery: 78, utilization: 79 },
    { month: "Nov", fulfillment: 94, delivery: 89, utilization: 82 },
  ];
  pageContent.innerHTML = `
    <div class="page-title-row"><div><div class="eyebrow"><span class="eyebrow-line"></span>OPERATIONS INTELLIGENCE · SAMPLE DATA</div><h1>Reports &amp; analytics</h1><p class="page-subtitle">Explore warehouse performance trends and export a sample operations report.</p></div><button class="button button-primary" id="reportsExport" ${hasWarehouseData() ? "" : "disabled"}><svg viewBox="0 0 24 24" fill="none"><path d="M12 3.5v11m0 0 4-4m-4 4-4-4M5 16v4h14v-4"/></svg>Download CSV report</button></div>
    <div class="inventory-summary report-summary"><article class="metric-card"><span class="metric-label">Inventory value</span><div class="metric-value" title="₹${Math.round(inventoryValue).toLocaleString("en-IN")}">${formatInventoryValue(inventoryValue)}</div><span class="summary-note">Stock × unit cost</span></article><article class="metric-card"><span class="metric-label">Order fulfillment</span><div class="metric-value">96.8%</div><span class="summary-note summary-positive">↑ 2.4% vs. prior period</span></article><article class="metric-card"><span class="metric-label">Delivery completion</span><div class="metric-value">94.2%</div><span class="summary-note">326 sample deliveries</span></article></div>
    <section class="panel report-performance-panel"><div class="panel-heading inventory-heading"><div><h2>Monthly warehouse performance</h2><p>Fulfillment, on-time delivery, and utilization by month.</p></div><span class="chart-period-label">Jun – Nov</span></div><div class="bar-chart-legend"><span><i class="legend-purple"></i>Fulfillment</span><span><i class="legend-teal"></i>On-time delivery</span><span><i class="legend-amber"></i>Utilization</span></div><div class="grouped-bar-chart reports-bar-chart">${performance.map((month) => `<div class="bar-group"><div class="bar-set"><i class="bar-purple" style="--bar-height:${month.fulfillment}%"><span>${month.fulfillment}%</span></i><i class="bar-teal" style="--bar-height:${month.delivery}%"><span>${month.delivery}%</span></i><i class="bar-amber" style="--bar-height:${month.utilization}%"><span>${month.utilization}%</span></i></div><span>${month.month}</span></div>`).join("")}</div></section>
    <section class="panel report-table-panel"><div class="panel-heading inventory-heading"><div><h2>Report data dictionary</h2><p>Metrics calculated from the current warehouse records.</p></div></div><div class="table-wrap"><table><thead><tr><th>METRIC</th><th>CURRENT VALUE</th><th>DEFINITION</th><th>DATA SOURCE</th></tr></thead><tbody><tr><td class="inventory-product">Total products</td><td>${formatWarehouseCount(inventoryItems.length)}</td><td>Unique active SKUs in the catalog</td><td>Warehouse data</td></tr><tr><td class="inventory-product">Total inventory value</td><td>₹${Math.round(inventoryValue).toLocaleString("en-IN")}</td><td>Sum of on-hand stock × unit cost</td><td>Warehouse data</td></tr><tr><td class="inventory-product">Completed deliveries</td><td>${formatWarehouseCount(326)}</td><td>Orders marked delivered in the reporting period</td><td>Sample metric</td></tr><tr><td class="inventory-product">Warehouse utilization</td><td>82.4%</td><td>Used storage capacity divided by available capacity</td><td>Sample metric</td></tr><tr><td class="inventory-product">Delayed shipments</td><td>8</td><td>Active deliveries behind their estimated arrival time</td><td>Sample metric</td></tr></tbody></table></div><div class="report-disclaimer">Inventory totals are calculated from current product records. Operational metrics such as utilization remain illustrative.</div></section>
    <footer class="page-footer"><span>© ${new Date().getFullYear()} Warehouse</span><span><span class="footer-status-dot"></span>Sample workspace · Demo data</span><span>Reports export current sample records</span></footer>`;
}

function renderSettings() {
  pageContent.innerHTML = `
    <div class="page-title-row"><div><div class="eyebrow"><span class="eyebrow-line"></span>WORKSPACE CONFIGURATION</div><h1>Settings</h1><p class="page-subtitle">Configure this sample workspace’s location, language, and approved display names.</p></div></div>
    <div class="settings-grid">
      <section class="panel settings-panel"><div class="panel-heading inventory-heading"><div><h2>Regional preferences</h2><p>Set the warehouse's country, state, and district.</p></div></div>
        <div class="settings-detail"><span><strong>Country</strong><small>India</small></span><span class="settings-static">India</span></div>
        <div class="settings-detail"><span><strong>State</strong><small>Warehouse state</small></span><span class="settings-static">Telangana</span></div>
        <div class="settings-detail"><span><strong>District</strong><small>Active warehouse location</small></span><span class="settings-static">${escapeHTML(currentDistrict)}</span></div>
        <div class="settings-panel-actions"><button class="button button-secondary" data-open-location>Change district</button></div>
      </section>
      <section class="panel settings-panel"><div class="panel-heading inventory-heading"><div><h2>Language</h2><p>Choose the dashboard display language.</p></div></div>
        <div class="settings-language-choice">
          <label><input type="radio" name="settingsLanguage" value="system" ${languagePreference === "system" ? "checked" : ""} /><span><strong>System</strong><small>Follow device language</small></span></label>
          <label><input type="radio" name="settingsLanguage" value="en" ${languagePreference === "en" ? "checked" : ""} /><span><strong>English</strong><small>English interface</small></span></label>
          <label><input type="radio" name="settingsLanguage" value="te" ${languagePreference === "te" ? "checked" : ""} /><span><strong>తెలుగు</strong><small>తెలుగు ఇంటర్‌ఫేస్</small></span></label>
          <label><input type="radio" name="settingsLanguage" value="hi" ${languagePreference === "hi" ? "checked" : ""} /><span><strong>हिन्दी</strong><small>Hindi interface</small></span></label>
        </div>
      </section>
      <section class="panel settings-panel"><div class="panel-heading inventory-heading"><div><h2>Appearance</h2><p>Choose how the dashboard looks.</p></div></div>
        <div class="settings-language-choice">
          <label><input type="radio" name="settingsTheme" value="system" ${themePreference === "system" ? "checked" : ""} /><span><strong>System</strong><small>Follow system</small></span></label>
          <label><input type="radio" name="settingsTheme" value="light" ${themePreference === "light" ? "checked" : ""} /><span><strong>Light</strong><small>Light theme</small></span></label>
          <label><input type="radio" name="settingsTheme" value="light-blue" ${themePreference === "light-blue" ? "checked" : ""} /><span><strong>Light blue</strong><small>Light blue theme</small></span></label>
          <label><input type="radio" name="settingsTheme" value="dark" ${themePreference === "dark" ? "checked" : ""} /><span><strong>Dark</strong><small>Dark theme</small></span></label>
          <label><input type="radio" name="settingsTheme" value="dark-blue" ${themePreference === "dark-blue" ? "checked" : ""} /><span><strong>Dark blue</strong><small>Dark blue theme</small></span></label>
        </div>
      </section>
      <section class="panel settings-panel"><div class="panel-heading inventory-heading"><div><h2>Device layout</h2><p>Choose desktop, mobile, or responsive layout.</p></div></div>
        <div class="settings-language-choice">
          <label><input type="radio" name="deviceView" value="auto" ${deviceViewPreference === "auto" ? "checked" : ""} /><span><strong>Auto</strong><small>Use the current screen size</small></span></label>
          <label><input type="radio" name="deviceView" value="desktop" ${deviceViewPreference === "desktop" ? "checked" : ""} /><span><strong>Desktop</strong><small>Desktop layout</small></span></label>
          <label><input type="radio" name="deviceView" value="mobile" ${deviceViewPreference === "mobile" ? "checked" : ""} /><span><strong>Mobile</strong><small>Mobile layout</small></span></label>
        </div>
      </section>
    </div>
    <section class="panel settings-panel names-settings"><div class="panel-heading inventory-heading"><div><h2>Owner &amp; approved names</h2><p>Use the names provided for this sample workspace.</p></div><button class="button button-secondary" type="button" data-edit-approved-names>Edit approved names</button></div>
      <div class="owner-summary"><span class="profile-avatar">MS</span><span><strong>Workspace owner</strong><small>M.SAITEJA</small></span></div>
      <div class="approved-name-list" id="settingsApprovedNameList"></div>
    </section>
    <div class="sample-data-notice"><strong>Prototype status</strong><span>Orders and stock updates use PostgreSQL. Performance charts, delivery routes, and sensor readings use sample data.</span></div>
    <footer class="page-footer"><span>© ${new Date().getFullYear()} Warehouse</span><span><span class="footer-status-dot"></span>Sample workspace · Demo data</span><span>Workspace owner: M.SAITEJA</span></footer>`;
  renderApprovedNameDisplays();
}

function downloadExpiryReport() {
  const headers = ["Lot", "SKU", "Product", "Quantity", "Expiry date", "Days remaining", "Location", "Unit cost INR", "Estimated value at risk INR", "FEFO recommendation"];
  const rows = expiryBatches.map((batch) => {
    const daysRemaining = getDaysUntilExpiry(batch.expiryDate);
    const recommendation = getExpiryRecommendation(daysRemaining);
    const valueAtRisk = daysRemaining <= 30 ? batch.quantity * batch.unitCost : 0;
    return [
      batch.lot,
      batch.sku,
      batch.product,
      batch.quantity,
      formatExpiryDate(batch.expiryDate),
      daysRemaining,
      batch.location,
      batch.unitCost,
      valueAtRisk,
      recommendation.action,
    ];
  });
  const csv = [headers, ...rows]
    .map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(","))
    .join("\r\n");
  const link = document.createElement("a");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  link.href = url;
  link.download = "warehouse-expiry-wastage-report.csv";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast("Expiry and wastage report downloaded.");
}

function downloadReport() {
  if (!hasWarehouseData()) return;
  const headers = ["Report section", "Metric", "Value", "Notes"];
  const rows = [
    ["Dashboard", "Total products", inventoryItems.length, currentDistrict],
    ["Dashboard", "Total inventory value", Math.round(calculateInventoryValue()), "INR, stock × unit cost"],
    ["Dashboard", "Total orders", orders.length, currentDistrict],
    ["Dashboard", "Pending orders", countPendingOrders(), currentDistrict],
    ["Dashboard", "Completed deliveries", "326", "Sample workspace"],
    ["Dashboard", "Low stock products", countLowStock(), currentDistrict],
    ["Dashboard", "Warehouse utilization", "82.4%", "Illustrative capacity estimate"],
    ["Dashboard", "Delayed shipments", "8", "Sample workspace"],
    ...orders.map((order) => ["Order", order.id, order.customer, `${order.items} items · ${order.status} · ${order.priority}`]),
    ...inventoryItems.map((item) => ["Inventory", item.sku, item.name, `${item.stock} units · ${item.status}`]),
    ...deliveryRoutes.map((route) => ["Delivery route", route.id, route.destination, `${route.vehicle} · ${route.driver} · ETA ${route.eta} · ${route.status}`]),
  ];
  const csv = [headers, ...rows]
    .map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(","))
    .join("\r\n");
  const link = document.createElement("a");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  link.href = url;
  link.download = "warehouse-operations-report.csv";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast("Warehouse order report downloaded.");
}

document.addEventListener("click", (event) => {
  if (event.target.closest("[data-open-add-product]")) {
    openAddProductDialog();
    return;
  }
  const searchResult = event.target.closest("[data-global-search-page]");
  if (searchResult) {
    const page = searchResult.dataset.globalSearchPage;
    const query = searchResult.dataset.globalSearchQuery;
    searchInput.value = "";
    document.getElementById("globalSearchResults").hidden = true;
    setSearchOpen(false);
    navigateTo(page, query);
    return;
  }

  if (!event.target.closest(".search-box")) {
    document.getElementById("globalSearchResults").hidden = true;
    if (searchBox.classList.contains("is-open")) setSearchOpen(false);
  }
  if (!event.target.closest(".notification-wrap")) {
    setNotificationsOpen(false);
  }

  const notificationItem = event.target.closest("[data-notification-page]");
  if (notificationItem) {
    notificationItem.classList.remove("unread");
    updateNotificationCount();
    setNotificationsOpen(false);
    navigateTo(notificationItem.dataset.notificationPage);
    return;
  }

  const navigationLink = event.target.closest("[data-page]");
  if (navigationLink) {
    navigateTo(navigationLink.dataset.page);
    return;
  }

  const gotoButton = event.target.closest("[data-goto]");
  if (gotoButton) {
    if (gotoButton.matches("a")) event.preventDefault();
    navigateTo(gotoButton.dataset.goto);
    return;
  }

  if (event.target.closest("#createOrderButton, #ordersNewButton")) {
    const dialog = document.getElementById("orderDialog");
    dialog.querySelector(".form-error").hidden = true;
    dialog.showModal();
  }
  if (event.target.closest("#addProductButton")) {
    openAddProductDialog();
  }
  if (event.target.closest("#exportButton")) {
    downloadReport();
  }
  if (event.target.closest("#reportsExport")) {
    downloadReport();
  }
  if (event.target.closest("#expiryExport")) {
    downloadExpiryReport();
  }
  if (event.target.closest(".dialog-close")) {
    event.target.closest("dialog")?.close();
  }
  if (event.target.closest(".alert-dismiss")) {
    document.querySelector(".alert-banner")?.remove();
  }
  if (event.target.closest("#warehouseSwitcher")) {
    document.getElementById("districtSelect").value = currentDistrict;
    document.getElementById("locationDialog").showModal();
  }
  if (event.target.closest("#locationButton")) {
    document.getElementById("districtSelect").value = currentDistrict;
    document.getElementById("locationDialog").showModal();
  }
  if (event.target.closest("#teamButton")) {
    document.getElementById("teamDialog").showModal();
  }
  if (event.target.closest("[data-edit-approved-names]")) {
    const teamDialog = document.getElementById("teamDialog");
    if (!teamDialog.open) teamDialog.showModal();
    openApprovedNamesEditor();
  }
  const removeApprovedName = event.target.closest("[data-remove-approved-name]");
  if (removeApprovedName && draftApprovedNames) {
    draftApprovedNames.splice(Number(removeApprovedName.dataset.removeApprovedName), 1);
    renderApprovedNameEditor();
  }
  if (event.target.closest("#addApprovedName")) {
    const input = document.getElementById("newApprovedName");
    const name = input.value.trim();
    if (!name || name.length > 60) {
      input.focus();
      showToast("Enter an approved name of up to 60 characters.");
    } else if (draftApprovedNames.some((approvedName) => approvedName.toLowerCase() === name.toLowerCase())) {
      input.focus();
      showToast("That name is already on the approved list.");
    } else if (draftApprovedNames.length >= 40) {
      input.focus();
      showToast("Add between 1 and 40 unique approved names.");
    } else if (name.toLowerCase() === "m.saiteja") {
      input.focus();
      showToast("The workspace owner cannot be added to the editable names list.");
    } else {
      draftApprovedNames.push(name);
      renderApprovedNameEditor();
      input.value = "";
      input.focus();
    }
  }
  if (event.target.closest("#cancelApprovedNames")) {
    closeApprovedNamesEditor();
  }
  if (event.target.closest("[data-open-location]")) {
    document.getElementById("districtSelect").value = currentDistrict;
    document.getElementById("locationDialog").showModal();
  }
  if (event.target.closest("#openQrScanner")) {
    openQrScanner();
  }
  const qrButton = event.target.closest("[data-open-qr]");
  if (qrButton) openQrProduct(qrButton.dataset.openQr);
  const editButton = event.target.closest("[data-edit-product]");
  if (editButton) openEditProduct(editButton.dataset.editProduct);
  if (event.target.closest("#inventoryExport") && hasWarehouseData()) {
    const csvRows = [
      ["SKU", "Product", "Category", "On hand", "Reorder point", "Location", "Unit cost", "Inventory amount", "Manufacture date", "Expiry date", "Status"],
      ...inventoryItems.map((item) => [
        item.sku, item.name, item.category, item.stock, item.reorder, item.location,
        Number(item.unitCost) || 0, (Number(item.stock) || 0) * (Number(item.unitCost) || 0),
        item.manufactureDate || "", item.expiryDate || "", item.status,
      ]),
    ];
    const csv = csvRows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const link = document.createElement("a");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    link.href = url;
    link.download = "warehouse-inventory.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Inventory report downloaded.");
  }
  if (event.target.closest("#optimizeRoutes")) {
    routesOptimized = true;
    renderLogistics(true);
    showToast("Sample routes prioritized by stop count; map routing is not connected.");
  }
  const acknowledgeButton = event.target.closest("[data-ack-sensor]");
  if (acknowledgeButton) {
    acknowledgedIoTAlerts.add(acknowledgeButton.dataset.ackSensor);
    renderIoT();
    showToast("Sample sensor alert acknowledged.");
  }
  if (event.target.closest("[data-iot-refresh]")) {
    showToast("Sample sensor readings refreshed.");
  }
  if (event.target.closest("[data-iot-connect]")) {
    showToast("Connect your MQTT, Modbus, or IoT platform to enable live readings.");
  }
  const zoneButton = event.target.closest("[data-zone]");
  if (zoneButton) {
    showToast(`${zoneButton.dataset.zone} · Illustrative sensor readings.`);
  }
});

searchToggle.addEventListener("click", () => {
  if (searchBox.classList.contains("is-open")) {
    setSearchOpen(false);
  } else if (getComputedStyle(searchInput).display === "none") {
    setSearchOpen(true, true);
  } else {
    searchInput.focus();
  }
});

notificationButton.addEventListener("click", () => {
  setNotificationsOpen(notificationPanel.hidden);
});

document.getElementById("markNotificationsRead").addEventListener("click", () => {
  notificationPanel.querySelectorAll(".notification-item.unread").forEach((item) => item.classList.remove("unread"));
  updateNotificationCount();
});

document.getElementById("qrScannerForm").addEventListener("submit", (event) => {
  event.preventDefault();
  if (isQrScanActive(qrScanSession)) finishQrScan(qrScannerInput.value);
});

qrCameraStart.addEventListener("click", startQrCamera);
document.getElementById("uploadQrImage")?.addEventListener("click", () => qrImageUpload.click());
qrImageUpload.addEventListener("change", scanQrImage);
qrScannerDialog.addEventListener("close", () => {
  if (!qrScannerDialog.open) closeQrScanSession();
});
window.addEventListener("pagehide", () => {
  closeQrScanSession();
  qrScannerDialog.close();
});

document.getElementById("qrDetailContent").addEventListener("submit", async (event) => {
  const form = event.target;
  if (form.id === "qrProductEditForm") {
    event.preventDefault();
    if (warehouseDataState !== "ready" && warehouseDataState !== "sample") return;
    const formData = new FormData(form);
    const sku = form.dataset.sku;
    const payload = {
      district: currentDistrict,
      name: String(formData.get("name")).trim(),
      category: String(formData.get("category")),
      location: String(formData.get("location")).trim().toUpperCase(),
      stock: Number(formData.get("stock")),
      reorder: Number(formData.get("reorder")),
      unitCost: Number(formData.get("unitCost")),
      manufactureDate: String(formData.get("manufactureDate")),
      expiryDate: String(formData.get("expiryDate")),
    };
    const errorNotice = form.querySelector(".form-error");
    if (!payload.name || !payload.location || !payload.manufactureDate || !payload.expiryDate ||
        !Number.isInteger(payload.stock) || !Number.isInteger(payload.reorder) ||
        !Number.isFinite(payload.unitCost)) {
      errorNotice.textContent = "Complete every product field.";
      errorNotice.hidden = false;
      return;
    }
    if (payload.manufactureDate > payload.expiryDate) {
      errorNotice.textContent = "Expiry date must be on or after the manufacture date.";
      errorNotice.hidden = false;
      return;
    }
    const submitButton = form.querySelector('[type="submit"]');
    submitButton.disabled = true;
    submitButton.textContent = "Saving...";
    errorNotice.hidden = true;
    try {
      let item;
      if (window.location.protocol === "file:" || warehouseDataState === "sample") {
        const status = payload.stock <= 10 ? "Low stock" : payload.stock <= payload.reorder ? "Reorder soon" : "Healthy";
        const statusClass = payload.stock <= 10 ? "picking" : payload.stock <= payload.reorder ? "processing" : "shipped";
        item = { ...inventoryItems.find((record) => record.sku === sku), ...payload, sku, status, statusClass };
        inventoryItems = inventoryItems.map((record) => record.sku === sku ? item : record);
      } else {
        const updated = await postWarehouseJson(
          `/api/inventory/${encodeURIComponent(sku)}`,
          payload,
          "Could not update product.",
          "PUT"
        );
        item = updated.payload;
        inventoryItems = inventoryItems.map((record) => record.sku === sku ? item : record);
      }
      refreshWarehouseLists();
      openQrProduct(sku);
      showToast(`${item.name} updated. Inventory totals updated.`);
    } catch (error) {
      errorNotice.textContent = error.message;
      errorNotice.hidden = false;
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = "Save product changes";
    }
    return;
  }
  if (form.id !== "qrStockForm") return;
  event.preventDefault();
  if (warehouseDataState !== "ready" || stockAdjustmentPending) return;

  const errorNotice = form.querySelector(".form-error");
  const quantity = form.elements.quantity.valueAsNumber;
  if (!Number.isInteger(quantity) || quantity === 0) {
    errorNotice.textContent = "Enter a nonzero whole number.";
    errorNotice.hidden = false;
    return;
  }

  const { sku } = form.dataset;
  const district = currentDistrict;
  const detailDialog = document.getElementById("qrDetailDialog");
  stockAdjustmentPending = true;
  errorNotice.hidden = true;
  form.querySelector('[type="submit"]').disabled = true;

  try {
    const { payload: item, replayed } = await postWarehouseJson(`/api/inventory/${encodeURIComponent(sku)}/adjustments`,
      { district, quantity }, "Could not update stock.");
    if (district === currentDistrict) {
      if (replayed || warehouseDataState !== "ready") {
        await loadDatabaseData();
      } else {
        inventoryItems = inventoryItems.map((record) => record.sku === sku ? item : record);
        refreshWarehouseLists();
      }
      if (district === currentDistrict && warehouseDataState === "ready" &&
          detailDialog.open && detailDialog.dataset.sku === sku) openQrProduct(sku);
    }
    showToast(replayed ? `${sku} stock adjustment confirmed.` : `${sku} stock updated to ${item.stock} units.`);
  } catch (error) {
    if (detailDialog.open && form.isConnected) {
      errorNotice.textContent = error.message;
      errorNotice.hidden = false;
    } else {
      showToast(error.message);
    }
  } finally {
    stockAdjustmentPending = false;
    const submitButton = detailDialog.querySelector('#qrStockForm [type="submit"]');
    if (submitButton) submitButton.disabled = warehouseDataState !== "ready";
  }
});

document.getElementById("locationForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const district = document.getElementById("districtSelect").value;
  if (!telanganaDistricts.includes(district)) {
    showToast("Select a valid Telangana district.");
    return;
  }
  currentDistrict = district;
  savePreference("warehouse-district", district);
  updateRegion();
  document.getElementById("locationDialog").close();
  if (activePage === "Settings") renderSettings();
  if (activePage === "Logistics") renderLogistics(routesOptimized);
  void loadDatabaseData();
});

document.getElementById("approvedNamesForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const names = [...event.currentTarget.querySelectorAll("[data-approved-name-index]")]
    .map((input) => input.value.trim());
  const uniqueNames = new Set(names.map((name) => name.toLowerCase()));
  if (!names.length || names.length > 40 || names.some((name) => !name || name.length > 60) ||
      uniqueNames.size !== names.length || uniqueNames.has("m.saiteja")) {
    showToast("Add between 1 and 40 unique approved names.");
    return;
  }
  approvedNames = names;
  const saved = savePreference("warehouse-approved-names", JSON.stringify(approvedNames));
  renderApprovedNameDisplays();
  updateApprovedNameOptions();
  closeApprovedNamesEditor();
  showToast(saved ? "Approved names saved." : "Approved names updated for this session.");
});

document.getElementById("approvedNamesForm").addEventListener("input", (event) => {
  const index = Number(event.target.dataset.approvedNameIndex);
  if (Number.isInteger(index) && draftApprovedNames && index >= 0 && index < draftApprovedNames.length) {
    draftApprovedNames[index] = event.target.value;
  }
});

document.getElementById("teamDialog").addEventListener("close", closeApprovedNamesEditor);

function applyLanguagePreference() {
  currentLanguage = resolveLanguage(languagePreference);
  document.getElementById("languageSelect").value = languagePreference;
  const languageRadio = document.querySelector(`input[name="settingsLanguage"][value="${languagePreference}"]`);
  if (languageRadio) languageRadio.checked = true;
  if (activePage === "Dashboard") renderDashboard(ordersQuery);
  applyTranslations();
}

document.addEventListener("change", (event) => {
  const { id, name, value } = event.target;
  if (id === "languageSelect" || name === "settingsLanguage") {
    languagePreference = value;
    savePreference("warehouse-language", languagePreference);
    applyLanguagePreference();
    const languageName = { en: "English", te: "తెలుగు", hi: "हिन्दी" }[currentLanguage];
    const languageMessage = {
      en: languagePreference === "system" ? `Using your device language: ${languageName}.` : `Language changed to ${languageName}.`,
      te: languagePreference === "system" ? `మీ పరికర భాష: ${languageName}.` : `భాష ${languageName}కు మార్చబడింది.`,
      hi: languagePreference === "system" ? `डिवाइस की भाषा: ${languageName}.` : `भाषा ${languageName} में बदल दी गई।`,
    };
    showToast(languageMessage[currentLanguage]);
  } else if (id === "themeSelect" || name === "settingsTheme") {
    themePreference = value;
    savePreference("warehouse-theme", themePreference);
    applyTheme();
  } else if (id === "deviceViewSelect" || name === "deviceView") {
    deviceViewPreference = value;
    savePreference("warehouse-device-view", deviceViewPreference);
    applyDeviceView();
  }
});

window.matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => {
  if (themePreference === "system") applyTheme();
});

window.addEventListener("languagechange", () => {
  if (languagePreference === "system") applyLanguagePreference();
});

document.getElementById("productDialog").addEventListener("close", () => {
  const form = document.getElementById("productForm");
  delete form.dataset.editSku;
  form.elements.sku.disabled = false;
  form.querySelector('[type="submit"]').textContent = "Add product";
});

document.getElementById("productForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const submitButton = form.querySelector('[type="submit"]');
  const errorNotice = form.querySelector(".form-error");
  const formData = new FormData(form);
  const stock = Number(formData.get("stock"));
  const reorder = Number(formData.get("reorder"));
  const unitCost = Number(formData.get("unitCost"));
  const editingSku = form.dataset.editSku;
  const sku = String(editingSku || formData.get("sku")).trim().toUpperCase();
  const name = String(formData.get("name")).trim();
  const category = String(formData.get("category"));
  const location = String(formData.get("location")).trim().toUpperCase();
  const manufactureDate = String(formData.get("manufactureDate"));
  const expiryDate = String(formData.get("expiryDate"));

  if (!sku || !name || !location || !manufactureDate || !expiryDate ||
      !Number.isInteger(stock) || !Number.isInteger(reorder) || !Number.isFinite(unitCost)) {
    errorNotice.textContent = "Complete all product details.";
    errorNotice.hidden = false;
    return;
  }
  if (manufactureDate > expiryDate) {
    errorNotice.textContent = "Expiry date must be on or after the manufacture date.";
    errorNotice.hidden = false;
    return;
  }

  submitButton.disabled = true;
  submitButton.textContent = editingSku ? "Saving..." : "Adding...";
  errorNotice.hidden = true;
  const district = currentDistrict;
  const dialog = document.getElementById("productDialog");

  try {
    let item;
    if (window.location.protocol === "file:" || warehouseDataState === "sample") {
      if (!editingSku && inventoryItems.some((record) => record.sku.toLowerCase() === sku.toLowerCase())) {
        throw new Error("A product with this SKU already exists.");
      }
      const status = stock <= 10 ? "Low stock" : stock <= reorder ? "Reorder soon" : "Healthy";
      const statusClass = stock <= 10 ? "picking" : stock <= reorder ? "processing" : "shipped";
      let districtSku = sku;
      if (district !== "Hyderabad") {
        const districtCode = district.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase();
        if (!districtSku.includes(`-${districtCode}-`)) {
          districtSku = `SKU-${districtCode}-${districtSku.replace(/^SKU-/, "")}`;
        }
      }
      item = { sku: districtSku, name, category, stock, reorder, location, unitCost, manufactureDate, expiryDate, status, statusClass, movements: [] };
      inventoryItems = editingSku
        ? inventoryItems.map((record) => record.sku === editingSku ? { ...record, ...item } : record)
        : [item, ...inventoryItems];
    } else {
      if (editingSku) {
        ({ payload: item } = await postWarehouseJson(`/api/inventory/${encodeURIComponent(editingSku)}`, {
          district, name, category, stock, reorder, location, unitCost, manufactureDate, expiryDate,
        }, "Could not update product.", "PUT"));
        inventoryItems = inventoryItems.map((record) => record.sku === editingSku ? item : record);
      } else {
        ({ payload: item } = await postWarehouseJson("/api/inventory", {
          district, sku, name, category, stock, reorder, location, unitCost, manufactureDate, expiryDate,
        }, "Could not add product."));
        inventoryItems = [item, ...inventoryItems.filter((record) => record.sku !== item.sku)];
      }
    }
    refreshWarehouseLists();
    form.reset();
    form.elements.sku.disabled = false;
    delete form.dataset.editSku;
    dialog.close();
    showToast(`${item.name} ${editingSku ? "updated" : "added"}. Inventory totals updated.`);
  } catch (error) {
    errorNotice.textContent = error.message;
    errorNotice.hidden = false;
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = form.dataset.editSku ? "Save changes" : "Add product";
  }
});

document.getElementById("orderForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const submitButton = form.querySelector('[type="submit"]');
  if (warehouseDataState !== "ready" || submitButton.disabled) return;
  const formData = new FormData(form);
  const customer = String(formData.get("customer")).trim();
  const items = Number(formData.get("items"));
  const priority = String(formData.get("priority"));
  if (!customer || !Number.isInteger(items) || items < 1 || items > 999) return;

  const district = currentDistrict;
  const dialog = document.getElementById("orderDialog");
  const errorNotice = form.querySelector(".form-error");
  errorNotice.hidden = true;
  submitButton.disabled = true;
  submitButton.textContent = "Creating...";

  try {
    const { payload: order, replayed } = await postWarehouseJson("/api/orders", { customer, items, priority, district }, "Could not create order.");
    if (district === currentDistrict) {
      if (activePage === "Orders" || activePage === "Dashboard") {
        ordersQuery = "";
        searchInput.value = "";
      }
      if (replayed || warehouseDataState !== "ready") {
        await loadDatabaseData();
      } else {
        orders = [order, ...orders.filter((record) => record.id !== order.id)];
        refreshWarehouseLists();
      }
    }
    form.reset();
    dialog.close();
    showToast("Order saved.");
  } catch (error) {
    if (dialog.open) {
      errorNotice.textContent = error.message;
      errorNotice.hidden = false;
    } else {
      showToast(error.message);
    }
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Create order";
  }
});

document.getElementById("mobileMenu").addEventListener("click", () => {
  const isOpen = document.getElementById("appShell").classList.contains("nav-open");
  setNavigationOpen(!isOpen, isOpen);
});

document.getElementById("navBackdrop").addEventListener("click", () => {
  setNavigationOpen(false, true);
});

window.addEventListener("resize", () => {
  if (getComputedStyle(document.getElementById("mobileMenu")).display === "none") setNavigationOpen(false);
});

searchInput.addEventListener("input", (event) => {
  const query = event.target.value;
  renderGlobalSearchResults(query);
  if (activePage === "Orders" || activePage === "Dashboard") {
    renderOrders(query);
  } else if (activePage === "Inventory") {
    document.getElementById("inventorySearch").value = query;
    renderInventoryRows(query);
  }
});

searchInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    document.querySelector("#globalSearchResults:not([hidden]) .global-search-result")?.click();
  }
});

pageContent.addEventListener("input", (event) => {
  if (event.target.id === "inventorySearch") {
    renderInventoryRows(event.target.value);
  }
});

pageContent.addEventListener("submit", (event) => {
  if (event.target.id !== "slotAllocationForm") return;
  event.preventDefault();
  const formData = new FormData(event.target);
  const product = String(formData.get("product")).trim();
  const category = String(formData.get("category"));
  const movement = String(formData.get("movement"));
  const weight = String(formData.get("weight"));
  if (!product || !["Hardware", "Packaging", "Supplies", "Raw materials", "Finished goods"].includes(category) ||
      !["fast", "steady", "slow"].includes(movement) || !["light", "standard", "heavy"].includes(weight)) {
    showToast("Enter a product and choose valid storage attributes.");
    return;
  }
  renderStorageSlotRecommendations(product, category, movement, weight);
});

document.getElementById("assistantLauncher").addEventListener("click", () => {
  const assistant = document.getElementById("warehouseAssistant");
  setWarehouseAssistantOpen(assistant.hidden);
});

document.getElementById("assistantClose").addEventListener("click", () => {
  setWarehouseAssistantOpen(false);
});

document.getElementById("assistantForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = document.getElementById("assistantInput");
  askWarehouseAssistant(input.value);
  input.value = "";
  input.focus();
});

document.querySelector(".assistant-prompts").addEventListener("click", (event) => {
  const prompt = event.target.closest("[data-assistant-question]");
  if (!prompt) return;
  askWarehouseAssistant(prompt.dataset.assistantQuestion);
});

document.addEventListener("keydown", (event) => {
  if (document.querySelector("dialog[open]")) return;
  const navigationOpen = document.getElementById("appShell").classList.contains("nav-open");
  if (navigationOpen && event.key === "Tab") {
    const controls = document.querySelectorAll("#sidebar :is(a[href], button:not(:disabled))");
    const first = controls[0];
    const last = controls[controls.length - 1];
    if ((event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
    return;
  }
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    if (navigationOpen) setNavigationOpen(false);
    setSearchOpen(true, true);
  }
  if (event.key === "Escape") {
    const restoreSearchFocus = searchBox.classList.contains("is-open") && document.activeElement === searchInput;
    const restoreNotificationFocus = notificationPanel.contains(document.activeElement);
    setSearchOpen(false);
    setNotificationsOpen(false);
    if (!document.getElementById("warehouseAssistant").hidden) setWarehouseAssistantOpen(false);
    if (restoreNotificationFocus) notificationButton.focus();
    if (restoreSearchFocus) searchToggle.focus();
    if (navigationOpen) setNavigationOpen(false, true);
  }
});

const translationObserver = new MutationObserver(applyTranslations);
translationObserver.observe(document.body, { childList: true, subtree: true });
initializePreferences();
updateNotificationCount();

function refreshWarehouseLists() {
  updateInventoryAlerts();
  if (activePage === "Dashboard") renderDashboard(ordersQuery);
  if (activePage === "Orders") renderOrdersPage(ordersQuery);
  if (activePage === "Inventory") renderInventory(document.getElementById("inventorySearch")?.value ?? "");
  const reportsExport = document.getElementById("reportsExport");
  if (reportsExport) reportsExport.disabled = !hasWarehouseData();
  if (!document.getElementById("globalSearchResults").hidden) renderGlobalSearchResults(searchInput.value);
}

const retryWarehouseData = document.getElementById("retryWarehouseData");
retryWarehouseData?.addEventListener("click", () => void loadDatabaseData());

function setWarehouseDataState(state) {
  warehouseDataState = state;
  const notice = document.getElementById("warehouseDataStatus");
  const messages = {
    loading: "Loading orders and inventory…",
    sample: "Sample data. Start the Warehouse server to save orders and stock changes.",
    unavailable: "Could not load orders and inventory.",
  };
  notice.textContent = messages[state] ?? "";
  notice.hidden = !notice.textContent;
  if (retryWarehouseData) retryWarehouseData.hidden = state !== "unavailable";
  refreshWarehouseLists();
}

async function loadDatabaseData() {
  warehouseDataRequest?.abort();
  const district = currentDistrict;
  orders = [];
  inventoryItems = [];
  if (window.location.protocol === "file:") {
    const districtIndex = telanganaDistricts.indexOf(district);
    const districtCodes = {
      "Adilabad":"ADB","Bhadradri Kothagudem":"BKT","Hanamkonda":"HAN","Hyderabad":"HYD",
      "Jagtial":"JGT","Jangaon":"JGN","Jayashankar Bhupalpally":"JBP","Jogulamba Gadwal":"JOG",
      "Kamareddy":"KMR","Karimnagar":"KRN","Khammam":"KHM","Kumuram Bheem Asifabad":"KBA",
      "Mahabubabad":"MBA","Mahabubnagar":"MBN","Mancherial":"MCH","Medak":"MDK",
      "Medchal-Malkajgiri":"MMG","Mulugu":"MLG","Nagarkurnool":"NKN","Nalgonda":"NLG",
      "Narayanpet":"NRP","Nirmal":"NRM","Nizamabad":"NZB","Peddapalli":"PDL",
      "Rajanna Sircilla":"RSC","Rangareddy":"RNG","Sangareddy":"SNG","Siddipet":"SDP",
      "Suryapet":"SRY","Vikarabad":"VKB","Wanaparthy":"WNP","Warangal":"WGL","Yadadri Bhuvanagiri":"YBG",
    };
    const code = districtCodes[district];
    inventoryItems = sampleInventoryItems.map((item, index) => ({
      ...item,
      sku: district === "Hyderabad" ? item.sku : `SKU-${code}-${1001 + index}`,
      stock: index % 31 === 0 ? 5 : 18 + (((index * 37) + districtIndex * 13) % 235),
      reorder: 20 + (((index * 11) + districtIndex * 13) % 45),
      unitCost: (Number(item.unitCost) || 0) + districtIndex * 13,
      location: `${["A","B","C","D"][(index + districtIndex * 13) % 4]}-${String((index % 12) + 1).padStart(2,"0")}-${String((index % 18) + 1).padStart(2,"0")}`,
    })).map((item) => ({
      ...item,
      status: item.stock <= 10 ? "Low stock" : item.stock <= item.reorder ? "Reorder soon" : "Healthy",
      statusClass: item.stock <= 10 ? "picking" : item.stock <= item.reorder ? "processing" : "shipped",
    }));
    orders = sampleOrders.map((order, index) => ({
      ...order,
      id: district === "Hyderabad" ? order.id : `ORD-${code}-${7830 + index}`,
      customer: sampleOrderCustomers[(index + districtIndex * 5) % sampleOrderCustomers.length],
      initials: sampleOrderCustomers[(index + districtIndex * 5) % sampleOrderCustomers.length].split(/[\s.]+/).filter(Boolean).slice(0,2).map((part) => [...part][0].toUpperCase()).join(""),
      items: 1 + (((index + districtIndex * 5) * 7) % 12),
    }));
    setWarehouseDataState("sample");
    return;
  }

  const request = new AbortController();
  warehouseDataRequest = request;
  const options = { signal: request.signal, cache: "no-store" };
  const query = `?district=${encodeURIComponent(district)}`;
  setWarehouseDataState("loading");
  const timeout = window.setTimeout(() => request.abort(new Error("Warehouse data request timed out.")), warehouseRequestTimeout);
  try {
    const [inventoryResponse, ordersResponse] = await Promise.all([
      fetch(`/api/inventory${query}`, options),
      fetch(`/api/orders${query}`, options),
    ]);
    if (!inventoryResponse.ok || !ordersResponse.ok) throw new Error("Database API unavailable.");
    const [nextInventoryItems, nextOrders] = await Promise.all([
      inventoryResponse.json(),
      ordersResponse.json(),
    ]);
    if (!Array.isArray(nextInventoryItems) || !Array.isArray(nextOrders)) {
      throw new Error("Database API returned invalid data.");
    }
    if (request !== warehouseDataRequest) return;
    if (request.signal.aborted) throw request.signal.reason;
    inventoryItems = nextInventoryItems;
    orders = nextOrders;
  } catch (error) {
    if (request !== warehouseDataRequest) return;
    request.abort();
    console.warn("Could not load warehouse data.", error);
    setWarehouseDataState("unavailable");
    return;
  } finally {
    window.clearTimeout(timeout);
  }
  setWarehouseDataState("ready");
}

void loadDatabaseData();
