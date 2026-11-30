/* KIN automatic language detection — English, French, Portuguese, Swahili, Lingala, Afrikaans.
   Country is detected by IP; browser language is the fallback. No manual language picker. */
(() => {
  const countryLanguage = {
    ZA:"en", BW:"en", ZM:"en", ZW:"en", MW:"en", LS:"en", SZ:"en",
    CD:"fr", CG:"fr", GA:"fr", CM:"fr", CI:"fr", SN:"fr", BJ:"fr", TG:"fr",
    AO:"pt", MZ:"pt", BR:"pt", PT:"pt",
    TZ:"sw", KE:"sw",
    NA:"af"
  };
  const dictionaries = {
    fr: {
      "BUY":"ACHETER","RENT":"LOUER","SELL":"VENDRE","RENOVATE":"RÉNOVER","BUILD":"CONSTRUIRE","MODERN HOMES":"MAISONS MODERNES",
      "CLIENT LOGIN":"CONNEXION CLIENT","CREATE ACCOUNT":"CRÉER UN COMPTE","Find a property":"Trouvez un bien immobilier",
      "to call your own.":"qui vous ressemble.","Explore homes, apartments and land for sale or rent — then get help improving, renovating or building your property.":"Découvrez des maisons, appartements et terrains à vendre ou à louer, et bénéficiez d’un accompagnement pour rénover ou construire.",
      "FOR SALE":"À VENDRE","TO RENT":"À LOUER","LOCATION":"LOCALISATION","PROPERTY TYPE":"TYPE DE BIEN","SEARCH":"RECHERCHER",
      "PROPERTY COLLECTION":"NOS BIENS IMMOBILIERS","Explore properties":"Découvrir les biens","View all properties ↗":"Voir tous les biens ↗",
      "MORE THAN PROPERTY SEARCH":"BIEN PLUS QU’UNE RECHERCHE IMMOBILIÈRE","Own it.":"Devenez propriétaire.","Improve it.":"Améliorez votre bien.",
      "Property sales & rentals":"Vente et location de biens","CREATE YOUR ACCOUNT ↗":"CRÉER VOTRE COMPTE ↗",
      "LET'S GET STARTED":"COMMENÇONS","SEND AN ENQUIRY ↗":"ENVOYER UNE DEMANDE ↗"
    },
    pt: {
      "BUY":"COMPRAR","RENT":"ALUGAR","SELL":"VENDER","RENOVATE":"RENOVAR","BUILD":"CONSTRUIR","MODERN HOMES":"CASAS MODERNAS",
      "CLIENT LOGIN":"ENTRAR","CREATE ACCOUNT":"CRIAR CONTA","Find a property":"Encontre um imóvel","to call your own.":"para chamar de seu.",
      "FOR SALE":"À VENDA","TO RENT":"PARA ALUGAR","LOCATION":"LOCALIZAÇÃO","PROPERTY TYPE":"TIPO DE IMÓVEL","SEARCH":"PESQUISAR",
      "PROPERTY COLLECTION":"IMÓVEIS","Explore properties":"Explore imóveis","View all properties ↗":"Ver todos os imóveis ↗",
      "MORE THAN PROPERTY SEARCH":"MAIS DO QUE PESQUISA IMOBILIÁRIA","Own it.":"Tenha o seu.","Improve it.":"Melhore o seu imóvel.",
      "Property sales & rentals":"Compra e arrendamento de imóveis","CREATE YOUR ACCOUNT ↗":"CRIAR A SUA CONTA ↗",
      "LET'S GET STARTED":"VAMOS COMEÇAR","SEND AN ENQUIRY ↗":"ENVIAR PEDIDO ↗"
    },
    sw: {
      "BUY":"NUNUA","RENT":"KODISHA","SELL":"UZA","RENOVATE":"KARABATI","BUILD":"JENGA","MODERN HOMES":"NYUMBA ZA KISASA",
      "CLIENT LOGIN":"INGIA KWA MIJ","CREATE ACCOUNT":"FUNGUA AKAUNTI","Find a property":"Tafuta nyumba","FOR SALE":"INAYOUZWA",
      "TO RENT":"YA KUKODISHA","LOCATION":"MAHALI","PROPERTY TYPE":"AINA YA NYUMBA","SEARCH":"TAFUTA",
      "Explore properties":"Angalia nyumba","View all properties ↗":"Tazama nyumba zote ↗","Property sales & rentals":"Uuzaji na ukodishaji wa nyumba",
      "CREATE YOUR ACCOUNT ↗":"FUNGUA AKAUNTI YAKO ↗","SEND AN ENQUIRY ↗":"TUMA OMBI ↗"
    },
    ln: {
      "BUY":"SOMBA","RENT":"KODELA","SELL":"TEKA","RENOVATE":"BONGISA","BUILD":"TONGA","MODERN HOMES":"BANDA YA SIKA",
      "CLIENT LOGIN":"KOTA NA KONTI","CREATE ACCOUNT":"FUNGOLA KONTI","Find a property":"Luka ndako","FOR SALE":"YA KOTEKA",
      "TO RENT":"YA KOKODELA","LOCATION":"ESIKA","PROPERTY TYPE":"LOLENGE YA NDako","SEARCH":"LUKA",
      "Explore properties":"Tala bandako","View all properties ↗":"Tala bandako nyonso ↗"
    },
    af: {
      "BUY":"KOOP","RENT":"HUUR","SELL":"VERKOOP","RENOVATE":"OPKNAP","BUILD":"BOU","MODERN HOMES":"MODERNE HUISE",
      "CLIENT LOGIN":"KLIËNT AANMELD","CREATE ACCOUNT":"SKEP REKENING","Find a property":"Vind ’n eiendom","FOR SALE":"TE KOOP",
      "TO RENT":"TE HUUR","LOCATION":"LIGGING","PROPERTY TYPE":"EIENDOMSTIPE","SEARCH":"SOEK",
      "Explore properties":"Verken eiendomme","View all properties ↗":"Bekyk alle eiendomme ↗"
    }
  };
  const browserLanguage = () => {
    const langs = navigator.languages || [navigator.language || "en"];
    for (const raw of langs) {
      const code = String(raw).toLowerCase().split("-")[0];
      if (["en","fr","pt","sw","ln","af"].includes(code)) return code;
    }
    return "en";
  };
  const apply = (lang) => {
    const dict = dictionaries[lang] || {};
    document.documentElement.lang = lang;
    document.documentElement.dataset.kinLanguage = lang;
    if (!dict || !Object.keys(dict).length) return;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      const original = node.nodeValue;
      const trimmed = original.trim();
      if (!trimmed) return;
      if (dict[trimmed]) node.nodeValue = original.replace(trimmed, dict[trimmed]);
    });
    document.querySelectorAll("input[placeholder],button[aria-label],img[alt]").forEach(el => {
      const attr = el.hasAttribute("placeholder") ? "placeholder" : el.hasAttribute("aria-label") ? "aria-label" : "alt";
      if (dict[el.getAttribute(attr)]) el.setAttribute(attr, dict[el.getAttribute(attr)]);
    });
    document.querySelectorAll("select option").forEach(el => {
      if (dict[el.textContent.trim()]) el.textContent = dict[el.textContent.trim()];
    });
  };
  const detect = async () => {
    let lang = browserLanguage();
    try {
      const response = await fetch("https://ipapi.co/json/", {headers:{Accept:"application/json"}});
      if (response.ok) {
        const data = await response.json();
        lang = countryLanguage[String(data.country_code || "").toUpperCase()] || lang;
      }
    } catch (_) { /* browser language fallback */ }
    apply(lang);
  };
  detect();
})();
