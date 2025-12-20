const express = require('express');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;


app.use(cors());
app.use(express.json());
app.use(express.static('public'));


const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);


const model = genAI.getGenerativeModel({ 
  model: "models/gemini-2.5-flash",
  generationConfig: {
    temperature: 0.7,
    maxOutputTokens: 1024,
  }
});


const TONES = {
  formal: {
    name: 'Formal',
    icon: '👔',
    description: 'Professional & polished',
    prompt: 'Rewrite this text in a formal, professional tone suitable for business or academic contexts. Maintain clarity and professionalism:'
  },
  casual: {
    name: 'Casual',
    icon: '😊',
    description: 'Friendly & conversational',
    prompt: 'Rewrite this text in a casual, friendly, conversational tone. Make it feel natural and approachable:'
  },
  funny: {
    name: 'Funny',
    icon: '😂',
    description: 'Humorous & entertaining',
    prompt: 'Rewrite this text in a funny, humorous way. Add wit and entertainment while keeping the core message:'
  },
  confident: {
    name: 'Confident',
    icon: '💪',
    description: 'Bold & assertive',
    prompt: 'Rewrite this text in a confident, assertive tone. Make it sound bold and self-assured:'
  },
  simple: {
    name: 'Simple',
    icon: '✨',
    description: 'Clear & easy',
    prompt: 'Rewrite this text in simple, clear language that anyone can understand. Use shorter sentences and common words:'
  },
  persuasive: {
    name: 'Persuasive',
    icon: '🎯',
    description: 'Convincing & compelling',
    prompt: 'Rewrite this text in a persuasive, compelling way. Make it convincing and impactful:'
  },
  concise: {
    name: 'Concise',
    icon: '⚡',
    description: 'Brief & direct',
    prompt: 'Rewrite this text to be more concise and brief. Keep only the essential information:'
  },
  creative: {
    name: 'Creative',
    icon: '🎨',
    description: 'Imaginative & artistic',
    prompt: 'Rewrite this text in a creative, imaginative way. Use vivid language and artistic expression:'
  }
};

async function rephraseText(text, tone) {
  try {
    const toneConfig = TONES[tone];
    if (!toneConfig) {
      throw new Error('Invalid tone selected');
    }

    const prompt = `${toneConfig.prompt}

Original text: "${text}"

Important: Return ONLY the rephrased text, no explanations, quotes, or extra commentary.`;

    const result = await model.generateContent(prompt);
    const rephrased = result.response.text().trim();

    return rephrased
      .replace(/^["']|["']$/g, '')
      .replace(/^\*\*|\*\*$/g, '')
      .trim();

  } catch (error) {
    console.error('Rephrasing error:', error);
    throw new Error('Failed to generate rephrase. Please try again.');
  }
}


async function generateAllTones(text, selectedTones) {
  const results = {};
  
 
  const promises = selectedTones.map(async (tone) => {
    try {
      const rephrased = await rephraseText(text, tone);
      results[tone] = {
        success: true,
        text: rephrased,
        wordCount: rephrased.split(/\s+/).filter(w => w).length,
        charCount: rephrased.length
      };
    } catch (error) {
      results[tone] = {
        success: false,
        error: error.message
      };
    }
  });

  await Promise.all(promises);
  return results;
}


function getTextStats(text) {
  const words = text.trim().split(/\s+/).filter(w => w.length > 0);
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
  
  return {
    characters: text.length,
    words: words.length,
    sentences: sentences.length,
    readingTime: Math.ceil(words.length / 200)
  };
}


app.post('/api/rephrase', async (req, res) => {
  try {
    const { text, tone } = req.body;

    if (!text || text.trim().length === 0) {
      return res.status(400).json({ error: 'Please enter some text' });
    }

    if (text.length > 5000) {
      return res.status(400).json({ error: 'Text too long (max 5000 characters)' });
    }

    if (!tone || !TONES[tone]) {
      return res.status(400).json({ error: 'Invalid tone selected' });
    }

    const rephrased = await rephraseText(text, tone);
    const stats = getTextStats(rephrased);

    res.json({
      success: true,
      original: text,
      rephrased: rephrased,
      tone: TONES[tone].name,
      stats: stats
    });

  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ 
      error: error.message || 'Failed to rephrase text. Please try again.' 
    });
  }
});


app.post('/api/rephrase-multiple', async (req, res) => {
  try {
    const { text, tones } = req.body;

    if (!text || text.trim().length === 0) {
      return res.status(400).json({ error: 'Please enter some text' });
    }

    if (text.length > 3000) {
      return res.status(400).json({ 
        error: 'Text too long for multiple variations (max 3000 characters)' 
      });
    }

    if (!tones || !Array.isArray(tones) || tones.length === 0) {
      return res.status(400).json({ error: 'Please select at least one tone' });
    }

    if (tones.length > 6) {
      return res.status(400).json({ error: 'Maximum 6 tones at once' });
    }

    const invalidTones = tones.filter(t => !TONES[t]);
    if (invalidTones.length > 0) {
      return res.status(400).json({ 
        error: `Invalid tones: ${invalidTones.join(', ')}` 
      });
    }

    const results = await generateAllTones(text, tones);
    const originalStats = getTextStats(text);

    res.json({
      success: true,
      original: text,
      originalStats: originalStats,
      results: results
    });

  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ 
      error: error.message || 'Failed to generate variations. Please try again.' 
    });
  }
});


app.get('/api/tones', (req, res) => {
  const tonesList = Object.keys(TONES).map(key => ({
    id: key,
    name: TONES[key].name,
    icon: TONES[key].icon,
    description: TONES[key].description
  }));

  res.json({
    success: true,
    tones: tonesList
  });
});


app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    tones: Object.keys(TONES).length
  });
});


app.get('/', (req, res) => {
  res.sendFile(__dirname + '/public/index.html');
});


app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ 
    error: 'Internal server error. Please try again.' 
  });
});


app.listen(PORT, () => {
  console.log("Server is running on port", PORT);
  console.log('Available Tones:');
  Object.keys(TONES).forEach(key => {
    console.log(`  ${TONES[key].icon} ${TONES[key].name} - ${TONES[key].description}`);
  });
  console.log('\n💡 Press Ctrl+C to stop the server\n');
});

process.on('SIGINT', () => {
  console.log('\n👋 Shutting down gracefully...');
  process.exit(0);
});


