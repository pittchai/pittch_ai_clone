import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.86.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface LeadRow {
  name: string;
  website: string | null;
  category: string;
  decision_maker_name: string | null;
  decision_maker_title: string | null;
  decision_maker_email: string | null;
  region: string;
  logo_url: string | null;
}

// Helper to get logo URL from domain using Clearbit
function getLogoUrl(website: string | null): string | null {
  if (!website) return null;
  try {
    const url = new URL(website.startsWith('http') ? website : `https://${website}`);
    const domain = url.hostname.replace('www.', '');
    return `https://logo.clearbit.com/${domain}`;
  } catch {
    return null;
  }
}

interface ColumnMapping {
  name: number;
  category: number;
  decision_maker_name: number | null;
  decision_maker_email: number | null;
  region: number | null;
  website: number | null;
  decision_maker_title: number | null;
}

// Valid categories for validation - expanded for admin lead management
const VALID_CATEGORIES = [
  "Arts & Crafts",
  "Automotive",
  "Beauty & Cosmetics",
  "Computer & Software",
  "Education",
  "Entertainment",
  "Fashion & Apparel",
  "Food & Beverage",
  "Health & Wellness",
  "Home & Garden",
  "Pets",
  "Professional Services",
  "Real Estate",
  "Restaurants",
  "Retail",
  "Sports & Outdoors",
  "Technology",
  "Travel",
];

// Category aliases for backward compatibility with CSV imports using short names
const CATEGORY_ALIASES: Record<string, string> = {
  // Arts & Crafts
  "arts & crafts": "Arts & Crafts",
  "arts": "Arts & Crafts",
  "crafts": "Arts & Crafts",
  "art": "Arts & Crafts",
  "diy": "Arts & Crafts",
  // Automotive
  "automotive": "Automotive",
  "auto": "Automotive",
  "cars": "Automotive",
  "vehicles": "Automotive",
  // Beauty & Cosmetics
  "beauty": "Beauty & Cosmetics",
  "cosmetics": "Beauty & Cosmetics",
  // Computer & Software
  "computer": "Computer & Software",
  "software": "Computer & Software",
  "saas": "Computer & Software",
  // Education
  "education": "Education",
  "learning": "Education",
  // Entertainment
  "entertainment": "Entertainment",
  "media": "Entertainment",
  // Fashion & Apparel
  "fashion": "Fashion & Apparel",
  "apparel": "Fashion & Apparel",
  "clothing": "Fashion & Apparel",
  // Food & Beverage
  "food": "Food & Beverage",
  "beverage": "Food & Beverage",
  // Health & Wellness
  "health": "Health & Wellness",
  "fitness": "Health & Wellness",
  "wellness": "Health & Wellness",
  "health & fitness": "Health & Wellness",
  // Home & Garden
  "home": "Home & Garden",
  "garden": "Home & Garden",
  "home & lifestyle": "Home & Garden",
  "lifestyle": "Home & Garden",
  // Pets
  "pets": "Pets",
  "pet": "Pets",
  "animals": "Pets",
  // Professional Services
  "professional services": "Professional Services",
  "services": "Professional Services",
  // Real Estate
  "real estate": "Real Estate",
  "realestate": "Real Estate",
  "property": "Real Estate",
  // Restaurants
  "restaurants": "Restaurants",
  "restaurant": "Restaurants",
  "dining": "Restaurants",
  "eatery": "Restaurants",
  // Retail
  "retail": "Retail",
  "shopping": "Retail",
  "ecommerce": "Retail",
  // Sports & Outdoors
  "sports": "Sports & Outdoors",
  "outdoors": "Sports & Outdoors",
  "sports & fitness": "Sports & Outdoors",
  // Technology
  "tech": "Technology",
  "technology": "Technology",
  "tech & gaming": "Technology",
  "gaming": "Technology",
  // Travel
  "travel": "Travel",
  "hospitality": "Travel",
  "travel & hospitality": "Travel",
};

// Security: Input validation constants
const MAX_NAME_LENGTH = 200;
const MAX_WEBSITE_LENGTH = 500;
const MAX_CATEGORY_LENGTH = 100;
const MAX_EMAIL_LENGTH = 254;
const MAX_TITLE_LENGTH = 200;
const MAX_REGION_LENGTH = 100;
const MAX_CSV_SIZE = 5 * 1024 * 1024; // 5MB max CSV size
const MAX_ROWS = 10000;

// Email validation regex
const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

// Sanitize input: remove HTML tags, trim, and limit length
function sanitizeString(input: string | null | undefined, maxLength: number): string | null {
  if (!input || typeof input !== 'string') return null;
  
  // Remove HTML/script tags to prevent XSS
  let sanitized = input.replace(/<[^>]*>/g, '');
  
  // Remove potentially dangerous characters
  sanitized = sanitized.replace(/[<>]/g, '');
  
  // Trim whitespace
  sanitized = sanitized.trim();
  
  // Limit length
  if (sanitized.length > maxLength) {
    sanitized = sanitized.substring(0, maxLength);
  }
  
  return sanitized || null;
}

// Validate email format
function isValidEmail(email: string | null): boolean {
  if (!email) return true; // null/empty is allowed
  if (email.length > MAX_EMAIL_LENGTH) return false;
  return EMAIL_REGEX.test(email);
}

// Validate URL format (basic check)
function isValidUrl(url: string | null): boolean {
  if (!url) return true; // null/empty is allowed
  try {
    // Only allow http/https protocols
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

// Find closest matching category (case-insensitive) with alias support
function matchCategory(input: string): string | null {
  const normalized = input.toLowerCase().trim();
  
  // First check exact match with valid categories
  for (const category of VALID_CATEGORIES) {
    if (category.toLowerCase() === normalized) {
      return category;
    }
  }
  
  // Then check aliases for backward compatibility
  if (CATEGORY_ALIASES[normalized]) {
    return CATEGORY_ALIASES[normalized];
  }
  
  // Try partial match with aliases
  for (const [alias, category] of Object.entries(CATEGORY_ALIASES)) {
    if (normalized.includes(alias) || alias.includes(normalized)) {
      return category;
    }
  }
  
  // Try partial match with valid categories
  for (const category of VALID_CATEGORIES) {
    if (category.toLowerCase().includes(normalized) || normalized.includes(category.toLowerCase())) {
      return category;
    }
  }
  
  return null;
}

// Parse CSV line handling quoted fields
function parseCSVLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;
  
  for (let j = 0; j < line.length; j++) {
    const char = line[j];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      fields.push(current.trim().replace(/^"|"$/g, ''));
      current = '';
    } else {
      current += char;
    }
  }
  fields.push(current.trim().replace(/^"|"$/g, ''));
  
  return fields;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Verify JWT and admin role
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Authorization header required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid or expired token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if user has super_admin role (only super_admin can import leads)
    const { data: isAdmin, error: roleError } = await supabase.rpc('has_role', {
      _user_id: user.id,
      _role: 'super_admin'
    });

    if (roleError || !isAdmin) {
      console.log(`User ${user.id} attempted admin action without super_admin role`);
      return new Response(
        JSON.stringify({ error: 'Super Admin access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Admin ${user.email} importing leads`);

    const { csvData, columnMapping } = await req.json();

    if (!csvData || typeof csvData !== 'string') {
      return new Response(
        JSON.stringify({ error: 'CSV data is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!columnMapping) {
      return new Response(
        JSON.stringify({ error: 'Column mapping is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate required column mappings
    if (columnMapping.name === null || columnMapping.name === undefined || columnMapping.name < 0) {
      return new Response(
        JSON.stringify({ error: 'Brand Name column mapping is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (columnMapping.category === null || columnMapping.category === undefined || columnMapping.category < 0) {
      return new Response(
        JSON.stringify({ error: 'Category column mapping is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Security: Check CSV size
    if (csvData.length > MAX_CSV_SIZE) {
      return new Response(
        JSON.stringify({ error: 'CSV file too large. Maximum size is 5MB.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Fetch existing emails AND names for duplicate detection
    console.log('Fetching existing contacts for duplicate detection...');
    const { data: existingLeads, error: fetchError } = await supabase
      .from('lead_pool')
      .select('decision_maker_email, decision_maker_name')
      .not('decision_maker_email', 'is', null);

    if (fetchError) {
      console.error('Error fetching existing leads:', fetchError);
    }

    // Build sets for email and name+email combo detection
    const existingEmails = new Set<string>(
      (existingLeads || [])
        .map(l => l.decision_maker_email?.toLowerCase())
        .filter((e): e is string => !!e)
    );

    // Build set of existing name+email combos for duplicate detection
    const existingNameEmailCombos = new Set<string>(
      (existingLeads || [])
        .filter(l => l.decision_maker_email && l.decision_maker_name)
        .map(l => `${l.decision_maker_name!.toLowerCase().trim()}|${l.decision_maker_email!.toLowerCase().trim()}`)
    );

    console.log(`Found ${existingEmails.size} existing emails and ${existingNameEmailCombos.size} name+email combos in database`);

    // Parse CSV - always skip first row (header)
    const lines = csvData.trim().split('\n');
    const startIndex = 1; // Always skip header row
    
    // Security: Check row count
    if (lines.length - startIndex > MAX_ROWS) {
      return new Response(
        JSON.stringify({ error: `Too many rows. Maximum is ${MAX_ROWS} rows.` }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const leads: LeadRow[] = [];
    const parseErrors: string[] = [];
    const duplicates: string[] = [];
    const categoryErrors: string[] = [];
    const newEmailsInBatch = new Set<string>(); // Track emails within this batch
    const newNameEmailCombosInBatch = new Set<string>(); // Track name+email combos in batch

    const mapping: ColumnMapping = columnMapping;

    for (let i = startIndex; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      const fields = parseCSVLine(line);

      // Get values using column mapping
      const rawName = fields[mapping.name] || '';
      const rawCategory = fields[mapping.category] || '';
      const rawWebsite = mapping.website !== null && mapping.website >= 0 ? fields[mapping.website] : null;
      const rawDmName = mapping.decision_maker_name !== null && mapping.decision_maker_name >= 0 ? fields[mapping.decision_maker_name] : null;
      const rawDmTitle = mapping.decision_maker_title !== null && mapping.decision_maker_title >= 0 ? fields[mapping.decision_maker_title] : null;
      const rawDmEmail = mapping.decision_maker_email !== null && mapping.decision_maker_email >= 0 ? fields[mapping.decision_maker_email] : null;
      const rawRegion = mapping.region !== null && mapping.region >= 0 ? fields[mapping.region] : null;

      // Sanitize all inputs
      const name = sanitizeString(rawName, MAX_NAME_LENGTH);
      const website = sanitizeString(rawWebsite, MAX_WEBSITE_LENGTH);
      const rawCategoryCleaned = sanitizeString(rawCategory, MAX_CATEGORY_LENGTH);
      const decision_maker_name = sanitizeString(rawDmName, MAX_NAME_LENGTH);
      const decision_maker_title = sanitizeString(rawDmTitle, MAX_TITLE_LENGTH);
      const decision_maker_email = sanitizeString(rawDmEmail, MAX_EMAIL_LENGTH);
      const region = sanitizeString(rawRegion, MAX_REGION_LENGTH) || 'Global';

      // Validate required fields
      if (!name || !rawCategoryCleaned) {
        parseErrors.push(`Row ${i + 1}: Name and category are required`);
        continue;
      }

      // Validate and match category
      const category = matchCategory(rawCategoryCleaned);
      if (!category) {
        categoryErrors.push(`Row ${i + 1}: Invalid category "${rawCategoryCleaned}". Valid categories: ${VALID_CATEGORIES.join(', ')}`);
        continue;
      }

      // Validate email format
      if (decision_maker_email && !isValidEmail(decision_maker_email)) {
        parseErrors.push(`Row ${i + 1}: Invalid email format for "${decision_maker_email}"`);
        continue;
      }

      // Check for duplicate contact by email OR name+email combo
      if (decision_maker_email) {
        const emailLower = decision_maker_email.toLowerCase().trim();
        const nameLower = decision_maker_name?.toLowerCase().trim() || '';
        const comboKey = nameLower && emailLower ? `${nameLower}|${emailLower}` : '';
        
        // Check against existing database emails
        if (existingEmails.has(emailLower)) {
          duplicates.push(`Row ${i + 1}: Email "${decision_maker_email}" already exists in database`);
          continue;
        }
        
        // Check against emails in current batch
        if (newEmailsInBatch.has(emailLower)) {
          duplicates.push(`Row ${i + 1}: Duplicate email "${decision_maker_email}" found in CSV`);
          continue;
        }
        
        // Check for name+email combo duplicate in database
        if (comboKey && existingNameEmailCombos.has(comboKey)) {
          duplicates.push(`Row ${i + 1}: Contact "${decision_maker_name}" with email "${decision_maker_email}" already exists`);
          continue;
        }
        
        // Check for name+email combo duplicate in current batch
        if (comboKey && newNameEmailCombosInBatch.has(comboKey)) {
          duplicates.push(`Row ${i + 1}: Duplicate contact "${decision_maker_name}" (${decision_maker_email}) in CSV`);
          continue;
        }
        
        newEmailsInBatch.add(emailLower);
        if (comboKey) {
          newNameEmailCombosInBatch.add(comboKey);
        }
      }

      // Validate website URL if provided
      if (website && !isValidUrl(website)) {
        parseErrors.push(`Row ${i + 1}: Invalid website URL format for "${website}"`);
        continue;
      }

      leads.push({
        name,
        website,
        category,
        decision_maker_name,
        decision_maker_title,
        decision_maker_email,
        region,
        logo_url: getLogoUrl(website),
      });
    }

    console.log(`Parsed ${leads.length} valid leads, ${duplicates.length} duplicates, ${categoryErrors.length} category errors, ${parseErrors.length} parse errors`);

    if (leads.length === 0) {
      return new Response(
        JSON.stringify({ 
          success: false,
          error: 'No valid leads found in CSV', 
          imported: 0,
          total: lines.length - startIndex,
          skippedDuplicates: duplicates.length,
          duplicates: duplicates.slice(0, 20),
          invalidCategories: categoryErrors.length,
          categoryErrors: categoryErrors.slice(0, 20),
          parseErrors: parseErrors.slice(0, 20),
          insertErrors: [],
          validCategories: VALID_CATEGORIES
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Importing ${leads.length} leads to lead_pool`);

    // Insert leads in batches
    const batchSize = 100;
    let insertedCount = 0;
    const insertErrors: string[] = [];

    for (let i = 0; i < leads.length; i += batchSize) {
      const batch = leads.slice(i, i + batchSize).map(lead => ({
        name: lead.name,
        website: lead.website,
        category: lead.category,
        decision_maker_name: lead.decision_maker_name,
        decision_maker_title: lead.decision_maker_title,
        decision_maker_email: lead.decision_maker_email,
        region: lead.region,
        source: 'csv_import',
        logo_url: getLogoUrl(lead.website),
      }));

      const { data, error } = await supabase
        .from('lead_pool')
        .insert(batch)
        .select();

      if (error) {
        console.error('Batch insert error:', error);
        insertErrors.push(`Batch ${Math.floor(i / batchSize) + 1}: ${error.message}`);
      } else {
        insertedCount += data.length;
      }
    }

    console.log(`Successfully imported ${insertedCount} leads`);

    // Log the import to admin_actions audit table
    const { error: auditError } = await supabase
      .from("admin_actions")
      .insert({
        action_type: "LEAD_CSV_IMPORT",
        admin_user_id: user.id,
        target_user_id: user.id, // Self-action
        target_user_email: user.email,
        details: {
          admin_email: user.email,
          imported_at: new Date().toISOString(),
          imported_count: insertedCount,
          skipped_duplicates: duplicates.length,
          invalid_categories: categoryErrors.length,
          parse_errors: parseErrors.length,
        },
      });

    if (auditError) {
      console.error("Error logging to audit:", auditError);
      // Don't fail the request, just log the error
    }

    return new Response(
      JSON.stringify({ 
        success: true,
        imported: insertedCount,
        total: lines.length - startIndex,
        skippedDuplicates: duplicates.length,
        duplicates: duplicates.slice(0, 20),
        invalidCategories: categoryErrors.length,
        categoryErrors: categoryErrors.slice(0, 20),
        parseErrors: parseErrors.slice(0, 20),
        insertErrors,
        validCategories: VALID_CATEGORIES
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in import-leads-csv:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
