// Intelligent Free AI Tutor Fallback Engine
// Provides authentic, age-appropriate, multilingual tutoring across Classes 1-7
// including real step-by-step arithmetic & fraction solving when offline or unkeyed.

export const generateFreeTutorResponse = (message, context = {}) => {
  const {
    className = 'Class 5',
    subjectCode = 'mathematics',
    subjectName = 'Mathematics',
  } = context;

  const msg = message.trim();
  const lower = msg.toLowerCase();
  const isClass1or2 = className.includes('1') || className.includes('2');

  const isHintRequest = lower.includes('hint') || lower.includes('clue') || lower.includes('help with question') || lower.includes('ಸಲಹೆ') || lower.includes('ಸಂದೇಹ') || lower.includes('संकेत');
  const isPracticeRequest = lower.includes('practice') || lower.includes('quiz me') || lower.includes('ಅಭ್ಯಾಸ') || lower.includes('ಅಭ್ಯಾಸಕ್ಕಾಗಿ') || lower.includes('रसप्रश्न') || lower.includes('अभ्यास');

  // Detect actual math expressions first (even if user switched subject or asks e.g. "What is 2 + 2?" or "1/2 + 1/4")
  const hasFractionExpr = /\d+\s*\/\s*\d+\s*[\+\-]\s*\d+\s*\/\s*\d+/.test(msg);
  const hasArithmeticExpr = /\d+(\.\d+)?\s*[\+\-\*\/×÷]\s*\d+(\.\d+)?/.test(msg);

  // 1. KANNADA SUBJECT OR KANNADA SCRIPT DETECTED
  if (subjectCode === 'kannada' || /[\u0C80-\u0CFF]/.test(msg)) {
    if (hasFractionExpr || hasArithmeticExpr) {
      const mathAns = solveMathExpression(msg, className);
      if (mathAns) {
        return {
          reply: `ಗಣಿತದ ಹಂತ-ಹಂತದ ವಿವರಣೆ (${className}):\n\n${mathAns}\n\nಇದು ಕನ್ನಡ ತರಗತಿಯಾದ್ದರಿಂದ ನೀವು ಕನ್ನಡ ಪಾಠ, ವ್ಯಾಕರಣ ಅಥವಾ ಪದ್ಯಗಳ ಪ್ರಶ್ನೆಗಳನ್ನೂ ಕೇಳಬಹುದು!`,
          model: 'Guru AI Tutor (Built-in Solver)'
        };
      }
    }
    return handleKannadaQuery(msg, className, isHintRequest, isPracticeRequest);
  }

  // 2. HINDI SUBJECT OR DEVANAGARI SCRIPT DETECTED
  if (subjectCode === 'hindi' || /[\u0900-\u097F]/.test(msg)) {
    if (hasFractionExpr || hasArithmeticExpr) {
      const mathAns = solveMathExpression(msg, className);
      if (mathAns) {
        return {
          reply: `गणित का चरण-दर-चरण हल (${className}):\n\n${mathAns}\n\nआप हिन्दी व्याकरण, दोहे या पाठ से जुड़े प्रश्न भी पूछ सकते हैं!`,
          model: 'Guru AI Tutor (Built-in Solver)'
        };
      }
    }
    return handleHindiQuery(msg, className, isHintRequest, isPracticeRequest);
  }

  // 3. MATHEMATICS (with real expression + fraction step solver)
  if (
    subjectCode === 'mathematics' ||
    hasFractionExpr ||
    hasArithmeticExpr ||
    lower.includes('math') ||
    lower.includes('calculate') ||
    lower.includes('fraction') ||
    lower.includes('perimeter') ||
    lower.includes('area') ||
    lower.includes('divide') ||
    lower.includes('multiply') ||
    lower.includes('add') ||
    lower.includes('subtract')
  ) {
    return handleMathQuery(msg, lower, className, isClass1or2, isHintRequest, isPracticeRequest);
  }

  // 4. SCIENCE / EVS / BIOLOGY
  if (
    subjectCode === 'environmentalStudies' ||
    subjectCode === 'biology' ||
    lower.includes('plant') ||
    lower.includes('water') ||
    lower.includes('photosynthesis') ||
    lower.includes('rain') ||
    lower.includes('herbivore') ||
    lower.includes('carnivore') ||
    lower.includes('animal') ||
    lower.includes('seed') ||
    lower.includes('ecosystem') ||
    lower.includes('soil')
  ) {
    return handleScienceQuery(msg, lower, className, isHintRequest, isPracticeRequest);
  }

  // 5. COMPUTER SCIENCE
  if (
    subjectCode === 'computerScience' ||
    lower.includes('computer') ||
    lower.includes('hardware') ||
    lower.includes('software') ||
    lower.includes('internet') ||
    lower.includes('algorithm') ||
    lower.includes('code')
  ) {
    return handleComputerQuery(msg, lower, className);
  }

  // 6. ENGLISH SUBJECT
  if (
    subjectCode === 'english' ||
    lower.includes('grammar') ||
    lower.includes('noun') ||
    lower.includes('verb') ||
    lower.includes('tense') ||
    lower.includes('article') ||
    lower.includes('adjective') ||
    lower.includes('sentence') ||
    lower.includes('vocabulary')
  ) {
    return handleEnglishQuery(msg, lower, className);
  }

  return {
    reply: `Hello! I am Guru, your AI Tutor for ${className} (${subjectName}).\n\nRegarding: "${msg}"\n\n• Think about how this connects to real examples in daily life.\n• Ask me a specific math calculation (like "Explain 1/2 + 1/4"), a science concept ("How does photosynthesis work?"), or grammar questions in English, Kannada, or Hindi!`,
    model: 'Guru AI Tutor (Built-in Solver)'
  };
};

function gcd(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b !== 0) {
    const t = b;
    b = a % b;
    a = t;
  }
  return a || 1;
}

function solveMathExpression(msg, className) {
  // Fraction addition/subtraction: a/b + c/d or a/b - c/d
  const fracMatch = msg.match(/(\d+)\s*\/\s*(\d+)\s*([\+\-])\s*(\d+)\s*\/\s*(\d+)/);
  if (fracMatch) {
    const a = parseInt(fracMatch[1], 10);
    const b = parseInt(fracMatch[2], 10);
    const op = fracMatch[3];
    const c = parseInt(fracMatch[4], 10);
    const d = parseInt(fracMatch[5], 10);
    if (b === 0 || d === 0) return null;

    const lcm = (b * d) / gcd(b, d);
    const num1 = a * (lcm / b);
    const num2 = c * (lcm / d);
    const rawNum = op === '+' ? num1 + num2 : num1 - num2;
    const divisor = gcd(rawNum, lcm);
    const simNum = rawNum / divisor;
    const simDen = lcm / divisor;
    const finalFrac = simDen === 1 ? `${simNum}` : `${simNum}/${simDen}`;

    return `Solving ${a}/${b} ${op} ${c}/${d} Step by Step (${className}):\n\n` +
      `• Step 1: Find a common denominator (LCM of ${b} and ${d}) = ${lcm}.\n` +
      `• Step 2: Convert each fraction to denominator ${lcm}:\n` +
      `   - ${a}/${b} = (${a} × ${lcm / b}) / (${b} × ${lcm / b}) = ${num1}/${lcm}\n` +
      `   - ${c}/${d} = (${c} × ${lcm / d}) / (${d} × ${lcm / d}) = ${num2}/${lcm}\n` +
      `• Step 3: ${op === '+' ? 'Add' : 'Subtract'} the numerators:\n` +
      `   - (${num1} ${op} ${num2}) / ${lcm} = ${rawNum}/${lcm}\n` +
      (divisor > 1 ? `• Step 4: Simplify by dividing top and bottom by ${divisor} → ${finalFrac}\n\n` : '\n') +
      `Final Answer: ${finalFrac}`;
  }

  // Basic arithmetic: a + b, a - b, a * b, a / b
  const arithMatch = msg.match(/(\d+(?:\.\d+)?)\s*([\+\-\*\/×÷])\s*(\d+(?:\.\d+)?)/);
  if (arithMatch) {
    const x = parseFloat(arithMatch[1]);
    const rawOp = arithMatch[2];
    const y = parseFloat(arithMatch[3]);
    let ans;
    let opWord;
    if (rawOp === '+') { ans = x + y; opWord = 'Add'; }
    else if (rawOp === '-') { ans = x - y; opWord = 'Subtract'; }
    else if (rawOp === '*' || rawOp === '×') { ans = x * y; opWord = 'Multiply'; }
    else if ((rawOp === '/' || rawOp === '÷') && y !== 0) { ans = Number((x / y).toFixed(4)); opWord = 'Divide'; }
    else return null;

    return `Step-by-Step Calculation (${className}):\n\n` +
      `• Expression: ${x} ${rawOp} ${y}\n` +
      `• Step 1: ${opWord} ${x} and ${y}.\n` +
      `• Step 2: ${x} ${rawOp} ${y} = ${ans}\n\n` +
      `Final Answer: ${ans}`;
  }
  return null;
}

function handleKannadaQuery(msg, className, isHint, isPractice) {
  if (isPractice || msg.includes('ರಸಪ್ರಶ್ನೆ')) {
    return {
      reply: `ಖಂಡಿತ! ${className} ತರಗತಿಯ ಕನ್ನಡ ಅಭ್ಯಾಸ ಪ್ರಶ್ನೆ ಇಲ್ಲಿದೆ:\n\nಪ್ರಶ್ನೆ: 'ಬೆಟ್ಟ' ಎಂಬ ಪದದ ಸಮಾನಾರ್ಥಕ ಪದ ಯಾವುದು?\n೧) ಸಾಗರ\n೨) ಪರ್ವತ\n೩) ನದಿ\n೪) ಆಕಾಶ\n\nನಿಮ್ಮ ಉತ್ತರವನ್ನು ಕಳುಹಿಸಿ, ನಾನು ಸರಿ ಇದೆಯೇ ಎಂದು ಪರಿಶೀಲಿಸುತ್ತೇನೆ!`,
      model: 'Guru AI Tutor (Built-in Solver)'
    };
  }

  if (isHint) {
    return {
      reply: `ಸಲಹೆ (Hint): ಪ್ರಶ್ನೆಯನ್ನು ಎರಡು ಬಾರಿ ಗಮನವಿಟ್ಟು ಓದಿ. ವಾಕ್ಯದಲ್ಲಿ ಕರ್ತೃ, ಕರ್ಮ ಮತ್ತು ಕ್ರಿಯಾಪದಗಳನ್ನು ಗುರುತಿಸಿದರೆ ಸರಿಯಾದ ಉತ್ತರ ಸುಲಭವಾಗಿ ಸಿಗುತ್ತದೆ.`,
      model: 'Guru AI Tutor (Built-in Solver)'
    };
  }

  if (msg.includes('ವರ್ಣಮಾಲೆ') || msg.includes('ಸ್ವರ') || msg.includes('ವ್ಯಂಜನ')) {
    return {
      reply: `ಕನ್ನಡ ವರ್ಣಮಾಲೆಯ ವಿವರಣೆ (${className}):\n\n• ಒಟ್ಟು ಅಕ್ಷರಗಳು: ೪೯\n• ಸ್ವರಗಳು (೧೩): ಅ, ಆ, ಇ, ಈ, ಉ, ಊ, ಋ, ಎ, ಏ, ಐ, ಒ, ಓ, ಔ\n• ಯೋಗವಾಹಗಳು (೨): ಅಂ (ಅನುಸ್ವಾರ), ಅಃ (ವಿಸರ್ಗ)\n• ವ್ಯಂಜನಗಳು (೩೪): ಕ ಇಂದ ಳ ವರೆಗೆ\n  - ವರ್ಗೀಯ ವ್ಯಂಜನಗಳು: ೨೫\n  - ಅವರ್ಗೀಯ ವ್ಯಂಜನಗಳು: ೯\n\nಸ್ವರಗಳು ಸ್ವತಂತ್ರವಾಗಿ ಉಚ್ಚರಿಸಲ್ಪಡುತ್ತವೆ, ವ್ಯಂಜನಗಳು ಸ್ವರಗಳ ಸಹಾಯದಿಂದ ಉಚ್ಚರಿಸಲ್ಪಡುತ್ತವೆ.`,
      model: 'Guru AI Tutor (Built-in Solver)'
    };
  }

  if (msg.includes('ನಾಮಪದ') || msg.includes('ಕ್ರಿಯಾಪದ')) {
    return {
      reply: `ನಾಮಪದ ಮತ್ತು ಕ್ರಿಯಾಪದ (${className}):\n\n೧. ನಾಮಪದ: ವ್ಯಕ್ತಿ, ವಸ್ತು, ಸ್ಥಳ ಅಥವಾ ಪ್ರಾಣಿಯ ಹೆಸರನ್ನು ಸೂಚಿಸುವ ಪದ.\n   ಉದಾಹರಣೆ: ರಾಮು, ಹಸು, ಶಾಲೆ, ಮಾವಿನಹಣ್ಣು.\n\n೨. ಕ್ರಿಯಾಪದ: ಕೆಲಸ ಅಥವಾ ಕ್ರಿಯೆ ನಡೆಯುವುದನ್ನು ಸೂಚಿಸುವ ಪದ.\n   ಉದಾಹರಣೆ: ಓದಿದನು, ಬರೆಯುತ್ತಾರೆ, ತಿನ್ನುತ್ತಾನೆ.\n\nಉದಾಹರಣೆ ವಾಕ್ಯ: "ರಾಮು ಶಾಲೆಗೆ ಹೋದನು." ಇಲ್ಲಿ 'ರಾಮು' ಮತ್ತು 'ಶಾಲೆ' ನಾಮಪದಗಳು, 'ಹೋದನು' ಕ್ರಿಯಾಪದ!`,
      model: 'Guru AI Tutor (Built-in Solver)'
    };
  }

  if (msg.includes('ಬಸವಣ್ಣ') || msg.includes('ಕಾಯಕ') || msg.includes('ವಚನ')) {
    return {
      reply: `ಬಸವಣ್ಣನವರ "ಕಾಯಕವೇ ಕೈಲಾಸ" (${className}):\n\nನಾವು ಮಾಡುವ ಪ್ರಾಮಾಣಿಕ ಶ್ರಮದ ಕೆಲಸವೇ ಶ್ರೇಷ್ಠವಾದ ಪೂಜೆ. ಕಷ್ಟಪಟ್ಟು ದುಡಿದು ಸತ್ಯದ ಹಾದಿಯಲ್ಲಿ ನಡೆಯುವುದೇ ನಿಜವಾದ ಭಕ್ತಿ ಎಂಬುದು ಬಸವಣ್ಣನವರ ಸಂದೇಶವಾಗಿದೆ.`,
      model: 'Guru AI Tutor (Built-in Solver)'
    };
  }

  return {
    reply: `ನಮಸ್ಕಾರ! ${className} ಕನ್ನಡ ಕಲಿಕೆಗೆ ಸ್ವಾಗತ.\n\nನಿಮ್ಮ ಪ್ರಶ್ನೆ: "${msg}"\n\nಕನ್ನಡದಲ್ಲಿ ಸ್ವರ-ವ್ಯಂಜನ, ನಾಮಪದ-ಕ್ರಿಯಾಪದ, ವಚನ ಸಾಹಿತ್ಯ ಅಥವಾ ಅಭ್ಯಾಸ ರಸಪ್ರಶ್ನೆಗಳ ಬಗ್ಗೆ ನನ್ನನ್ನು ಕೇಳಿ!`,
    model: 'Guru AI Tutor (Built-in Solver)'
  };
}

function handleHindiQuery(msg, className, isHint, isPractice) {
  if (isPractice || msg.includes('प्रश्नोत्तरी')) {
    return {
      reply: `ज़रूर! ${className} हिन्दी का अभ्यास प्रश्न:\n\nप्रश्न: 'दिन' शब्द का सही विलोम शब्द क्या है?\n१) सुबह\n२) रात\n३) शाम\n४) दोपहर\n\nअपना उत्तर लिखकर भेजें!`,
      model: 'Guru AI Tutor (Built-in Solver)'
    };
  }

  if (isHint) {
    return {
      reply: `संकेत (Hint): प्रश्न को ध्यान से दो बार पढ़ें और वाक्य के संज्ञा, सर्वनाम तथा क्रिया शब्दों पर ध्यान दें।`,
      model: 'Guru AI Tutor (Built-in Solver)'
    };
  }

  if (msg.includes('संज्ञा') || msg.includes('सर्वनाम')) {
    return {
      reply: `संज्ञा और सर्वनाम (${className}):\n\n१. संज्ञा: किसी व्यक्ति, वस्तु, स्थान या भाव का नाम। उदाहरण: मोहन, किताब, गाँव।\n२. सर्वनाम: संज्ञा के स्थान पर आने वाले शब्द। उदाहरण: मैं, तुम, वह, हम।\n\nउदाहरण: "राम स्कूल जाता है। वह रोज़ पढ़ता है।" यहाँ 'राम' संज्ञा और 'वह' सर्वनाम है!`,
      model: 'Guru AI Tutor (Built-in Solver)'
    };
  }

  if (msg.includes('कबीर') || msg.includes('दोहे') || msg.includes('रहीम')) {
    return {
      reply: `कबीरदास जी का दोहा (${className}):\n\n"गुरु गोविंद दोऊ खड़े, काके लागूं पाँय।\nबलिहारी गुरु आपने, गोविंद दियो बताय॥"\n\nअर्थ: गुरु का स्थान ईश्वर से भी ऊपर माना गया है क्योंकि गुरु ही ज्ञान देकर सही मार्ग दिखाते हैं।`,
      model: 'Guru AI Tutor (Built-in Solver)'
    };
  }

  return {
    reply: `नमस्ते! ${className} हिन्दी अध्ययन में आपका स्वागत है।\n\nआपका प्रश्न: "${msg}"\n\nआप संज्ञा-सर्वनाम, विलोम-पर्यायवाची, दोहे या अभ्यास प्रश्नों के बारे में पूछ सकते हैं!`,
    model: 'Guru AI Tutor (Built-in Solver)'
  };
}

function handleMathQuery(msg, lower, className, isClass1or2, isHint, isPractice) {
  const solved = solveMathExpression(msg, className);
  if (solved) {
    return { reply: solved, model: 'Guru AI Tutor (Built-in Solver)' };
  }

  if (isPractice) {
    return {
      reply: isClass1or2
        ? `Math Puzzle for ${className}:\n\nFarmer Ramesh has 8 red apples and picks 5 more. How many apples does he have in total?`
        : `Challenge for ${className} Math:\n\nA rectangular school field is 25 meters long and 10 meters wide. What is its Perimeter?\nHint: Perimeter = 2 × (Length + Width).`,
      model: 'Guru AI Tutor (Built-in Solver)'
    };
  }

  if (isHint) {
    return {
      reply: `Math Teacher Hint:\n1. Identify the numbers in the problem.\n2. Decide whether you need Addition (+), Subtraction (-), Multiplication (×), or Division (÷).\n3. Write down each step cleanly and verify your units.`,
      model: 'Guru AI Tutor (Built-in Solver)'
    };
  }

  if (lower.includes('fraction')) {
    return {
      reply: `Understanding Fractions (${className}):\n\n• Imagine 1 whole roti shared equally among 4 friends: each gets 1/4.\n• Numerator (top) = parts you have.\n• Denominator (bottom) = total equal parts.\n• To add fractions like 1/2 + 1/4, first make denominators equal: 2/4 + 1/4 = 3/4!`,
      model: 'Guru AI Tutor (Built-in Solver)'
    };
  }

  if (lower.includes('perimeter') || lower.includes('area')) {
    return {
      reply: `Perimeter vs. Area (${className}):\n\n• Perimeter = Boundary distance around a shape (Rectangle = 2 × (Length + Width), Square = 4 × Side).\n• Area = Space inside the boundary (Rectangle = Length × Width, Square = Side × Side).`,
      model: 'Guru AI Tutor (Built-in Solver)'
    };
  }

  return {
    reply: `Math Tutor (${className}):\n\nType any math problem (e.g., "1/2 + 1/4", "24 * 6", or "What is perimeter?") and I will solve it step by step!`,
    model: 'Guru AI Tutor (Built-in Solver)'
  };
}

function handleScienceQuery(msg, lower, className, isHint, isPractice) {
  if (isPractice) {
    return {
      reply: `Science Quiz (${className}):\n\nWhich green pigment inside plant leaves traps sunlight for photosynthesis?\nA) Chlorophyll\nB) Hemoglobin\nC) Melanin\nD) Carotene`,
      model: 'Guru AI Tutor (Built-in Solver)'
    };
  }

  if (lower.includes('photosynthesis') || lower.includes('plant')) {
    return {
      reply: `Photosynthesis Explained (${className}):\n\n1. Sunlight: Absorbed by green chlorophyll in leaves.\n2. Water: Taken up by roots from soil.\n3. Carbon Dioxide: Absorbed from air through leaf stomata.\n4. Output: Plants create glucose food and release fresh oxygen (O₂)!`,
      model: 'Guru AI Tutor (Built-in Solver)'
    };
  }

  if (lower.includes('herbivore') || lower.includes('carnivore')) {
    return {
      reply: `Herbivores vs Carnivores (${className}):\n\n• Herbivores eat only plants (cows, goats, deer, elephants).\n• Carnivores eat meat/other animals (lions, tigers, eagles).\n• Omnivores eat both plants and animals (humans, bears, crows).`,
      model: 'Guru AI Tutor (Built-in Solver)'
    };
  }

  if (lower.includes('water') || lower.includes('rain')) {
    return {
      reply: `Water Cycle & Rainwater Harvesting (${className}):\n\n1. Evaporation: Sun turns pond/river water into vapor.\n2. Condensation: Vapor cools high in the sky into clouds.\n3. Precipitation: Clouds release rain back to earth.\n4. Rainwater harvesting recharges village wells and farm soil.`,
      model: 'Guru AI Tutor (Built-in Solver)'
    };
  }

  return {
    reply: `Science Guide (${className}):\n\nRegarding "${msg}" — observe how plants, water, soil, and living organisms interact around you. Ask me about photosynthesis, herbivores/carnivores, or rainwater harvesting!`,
    model: 'Guru AI Tutor (Built-in Solver)'
  };
}

function handleComputerQuery(msg, lower, className) {
  if (lower.includes('hardware') || lower.includes('software')) {
    return {
      reply: `Hardware vs Software (${className}):\n\n• Hardware: Physical parts you can touch (monitor, keyboard, mouse, CPU).\n• Software: Programs and apps that instruct the hardware (web browser, learning app).`,
      model: 'Guru AI Tutor (Built-in Solver)'
    };
  }

  if (lower.includes('algorithm')) {
    return {
      reply: `What is an Algorithm? (${className})\n\nAn algorithm is a clear, step-by-step recipe to solve a problem — just like steps for making tea or solving a math problem!`,
      model: 'Guru AI Tutor (Built-in Solver)'
    };
  }

  return {
    reply: `Computer Science (${className}):\n\nComputers take Input (keyboard/mouse), Process it (CPU), and show Output (screen). Always keep passwords private and stay safe online!`,
    model: 'Guru AI Tutor (Built-in Solver)'
  };
}

function handleEnglishQuery(msg, lower, className) {
  if (lower.includes('noun') || lower.includes('naming')) {
    return {
      reply: `Nouns in English (${className}):\n\n• Common Noun: General name (village, river, book, teacher).\n• Proper Noun: Specific capitalized name (Hammad, Karnataka, Bengaluru).\n\nExample: "Ananya reads a book in Bengaluru." → 'Ananya' & 'Bengaluru' are Proper Nouns; 'book' is a Common Noun!`,
      model: 'Guru AI Tutor (Built-in Solver)'
    };
  }

  if (lower.includes('article')) {
    return {
      reply: `Articles: A, An, The (${className}):\n\n• "A": Before consonant sounds (a book, a mango).\n• "An": Before vowel sounds a, e, i, o, u (an apple, an hour).\n• "The": For specific or unique things (the sun, the village school).`,
      model: 'Guru AI Tutor (Built-in Solver)'
    };
  }

  if (lower.includes('tense') || lower.includes('verb')) {
    return {
      reply: `Verbs & Past Tense (${className}):\n\nA verb is an action word (walk, read, write). For Past Tense, regular verbs add "-ed" (walked, played), while irregular verbs change form (go → went, write → wrote).`,
      model: 'Guru AI Tutor (Built-in Solver)'
    };
  }

  return {
    reply: `English Grammar (${className}):\n\nEvery complete sentence needs a Subject + Verb. Ask me about Nouns, Verbs, Tenses, or Articles (A, An, The)!`,
    model: 'Guru AI Tutor (Built-in Solver)'
  };
}
