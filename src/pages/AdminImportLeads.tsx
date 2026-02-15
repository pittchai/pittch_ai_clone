import { useState, useEffect, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { 
  Upload, ArrowLeft, ArrowRight, RefreshCw, FileText, Check,
  AlertTriangle, XCircle, ChevronDown, CheckCircle2, FileUp
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface ImportResult {
  success: boolean;
  imported: number;
  total: number;
  skippedDuplicates: number;
  duplicates: string[];
  invalidCategories: number;
  categoryErrors: string[];
  parseErrors: string[];
  insertErrors: string[];
  validCategories?: string[];
}

interface ColumnMapping {
  name: number;
  category: number;
  website: number;
  decision_maker_name: number;
  decision_maker_email: number;
  region: number;
  decision_maker_title: number;
}

// Smart auto-detection patterns for column names
const COLUMN_PATTERNS: Record<keyof ColumnMapping, string[]> = {
  name: ["brand", "company", "business", "name", "brand name", "company name"],
  category: ["category", "niche", "industry", "vertical", "sector"],
  website: ["website", "url", "company url", "domain", "site", "web", "link", "homepage"],
  decision_maker_name: ["contact", "person", "decision maker", "contact name", "dm name", "first name", "full name"],
  decision_maker_email: ["email", "mail", "e-mail", "contact email", "dm email"],
  region: ["region", "country", "location", "territory", "geo", "geography"],
  decision_maker_title: ["title", "position", "role", "job title", "job", "designation"]
};

const CATEGORIES = [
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

type Step = "upload" | "map" | "import";

const AdminImportLeads = () => {
  const navigate = useNavigate();
  const location = useLocation();
  
  const [currentStep, setCurrentStep] = useState<Step>("upload");
  const [isDragOver, setIsDragOver] = useState(false);
  
  // CSV Data State
  const [csvData, setCsvData] = useState<string>("");
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvPreviewData, setCsvPreviewData] = useState<string[][]>([]);
  const [fileName, setFileName] = useState<string>("");
  const [totalRows, setTotalRows] = useState<number>(0);
  
  // Column Mapping State
  const [columnMapping, setColumnMapping] = useState<ColumnMapping>({
    name: -1,
    category: -1,
    website: -1,
    decision_maker_name: -1,
    decision_maker_email: -1,
    region: -1,
    decision_maker_title: -1
  });

  // Import State
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [importProgress, setImportProgress] = useState({ current: 0, total: 0, percentage: 0 });

  // Check if data was passed from Admin page
  useEffect(() => {
    const state = location.state as { csvData?: string; csvHeaders?: string[]; csvPreviewData?: string[][]; fileName?: string; totalRows?: number } | null;
    if (state?.csvData && state?.csvHeaders) {
      setCsvData(state.csvData);
      setCsvHeaders(state.csvHeaders);
      setCsvPreviewData(state.csvPreviewData || []);
      setFileName(state.fileName || "uploaded.csv");
      setTotalRows(state.totalRows || 0);
      
      // Auto-detect and go to mapping
      const detectedMapping = autoDetectMapping(state.csvHeaders);
      setColumnMapping(detectedMapping);
      setCurrentStep("map");
    }
  }, [location.state]);

  // Parse CSV line handling quoted fields
  const parseCSVLine = (line: string): string[] => {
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
  };

  // Auto-detect column mapping based on header names
  const autoDetectMapping = (headers: string[]): ColumnMapping => {
    const mapping: ColumnMapping = {
      name: -1,
      category: -1,
      website: -1,
      decision_maker_name: -1,
      decision_maker_email: -1,
      region: -1,
      decision_maker_title: -1
    };

    headers.forEach((header, index) => {
      const normalizedHeader = header.toLowerCase().trim();
      
      for (const [field, patterns] of Object.entries(COLUMN_PATTERNS)) {
        for (const pattern of patterns) {
          if (normalizedHeader === pattern || 
              normalizedHeader.includes(pattern) || 
              pattern.includes(normalizedHeader)) {
            if (mapping[field as keyof ColumnMapping] === -1) {
              mapping[field as keyof ColumnMapping] = index;
            }
            break;
          }
        }
      }
    });

    return mapping;
  };

  const handleFileSelect = useCallback(async (file: File) => {
    if (!file.name.endsWith(".csv")) {
      toast.error("Please upload a CSV file");
      return;
    }

    try {
      const text = await file.text();
      const lines = text.trim().split('\n');
      
      if (lines.length < 2) {
        toast.error("CSV file must have at least a header row and one data row");
        return;
      }

      const headers = parseCSVLine(lines[0]);
      setCsvHeaders(headers);
      setCsvData(text);
      setFileName(file.name);
      setTotalRows(lines.length - 1);

      // Parse preview data (up to 5 rows)
      const previewRows: string[][] = [];
      for (let i = 1; i < Math.min(6, lines.length); i++) {
        previewRows.push(parseCSVLine(lines[i]));
      }
      setCsvPreviewData(previewRows);

      // Auto-detect column mapping
      const detectedMapping = autoDetectMapping(headers);
      setColumnMapping(detectedMapping);

      // Move to mapping step
      setCurrentStep("map");
      toast.success(`Loaded ${lines.length - 1} rows from ${file.name}`);
    } catch (error: any) {
      console.error("File read error:", error);
      toast.error("Failed to read CSV file");
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    
    const file = e.dataTransfer.files[0];
    if (file) {
      handleFileSelect(file);
    }
  }, [handleFileSelect]);

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
  }, []);

  const handleFileInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
    event.target.value = "";
  };

  const updateColumnMapping = (field: keyof ColumnMapping, value: string) => {
    setColumnMapping(prev => ({
      ...prev,
      [field]: value === "none" ? -1 : parseInt(value)
    }));
  };

  // Helper function to invoke edge function with retry logic
  const invokeWithRetry = async (
    chunkCsv: string, 
    accessToken: string,
    attempt: number = 1,
    maxAttempts: number = 3
  ): Promise<{ data: ImportResult | null; error: any }> => {
    try {
      const response = await supabase.functions.invoke("import-leads-csv", {
        body: { 
          csvData: chunkCsv,
          columnMapping: columnMapping
        },
        headers: {
          "Authorization": `Bearer ${accessToken}`
        }
      });
      return response;
    } catch (error: any) {
      console.error(`[IMPORT] Attempt ${attempt} failed:`, error);
      if (attempt < maxAttempts) {
        const delay = 1000 * attempt; // Exponential backoff: 1s, 2s, 3s
        console.log(`[IMPORT] Retrying in ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
        return invokeWithRetry(chunkCsv, accessToken, attempt + 1, maxAttempts);
      }
      throw error;
    }
  };

  const handleImport = async () => {
    if (columnMapping.name < 0) {
      toast.error("Please select a column for Brand Name");
      return;
    }
    if (columnMapping.category < 0) {
      toast.error("Please select a column for Category");
      return;
    }

    setCurrentStep("import");
    setIsImporting(true);
    setImportProgress({ current: 0, total: 0, percentage: 0 });

    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      // Session validation
      if (!session?.access_token) {
        toast.error("You must be logged in to import leads");
        setIsImporting(false);
        return;
      }
      
      // Reduced chunk size for more reliable imports
      const CHUNK_SIZE = 300;
      const DELAY_BETWEEN_CHUNKS = 300; // ms
      const lines = csvData.trim().split('\n');
      const header = lines[0];
      const dataLines = lines.slice(1);
      const totalChunks = Math.ceil(dataLines.length / CHUNK_SIZE);
      
      setImportProgress({ current: 0, total: totalChunks, percentage: 0 });
      
      // Aggregate results across all chunks
      let totalImported = 0;
      let totalSkippedDuplicates = 0;
      let allDuplicates: string[] = [];
      let allParseErrors: string[] = [];
      let allCategoryErrors: string[] = [];
      let allInsertErrors: string[] = [];
      let totalInvalidCategories = 0;
      let validCategories: string[] = [];
      let failedChunks = 0;
      
      for (let i = 0; i < dataLines.length; i += CHUNK_SIZE) {
        const chunkIndex = Math.floor(i / CHUNK_SIZE) + 1;
        const chunk = dataLines.slice(i, i + CHUNK_SIZE);
        const chunkCsv = [header, ...chunk].join('\n');
        
        console.log(`[IMPORT] Sending chunk ${chunkIndex}/${totalChunks} (${chunk.length} rows)`);
        
        try {
          const response = await invokeWithRetry(chunkCsv, session.access_token);

          if (response.error) {
            const errorMsg = response.error.message || response.error.name || 'Network error';
            console.error(`[IMPORT] Chunk ${chunkIndex} failed:`, response.error);
            allParseErrors.push(`Chunk ${chunkIndex}: ${errorMsg}`);
            failedChunks++;
          } else if (response.data) {
            const result = response.data as ImportResult;
            totalImported += result.imported || 0;
            totalSkippedDuplicates += result.skippedDuplicates || 0;
            totalInvalidCategories += result.invalidCategories || 0;
            
            if (result.duplicates?.length) allDuplicates.push(...result.duplicates);
            if (result.parseErrors?.length) allParseErrors.push(...result.parseErrors);
            if (result.categoryErrors?.length) allCategoryErrors.push(...result.categoryErrors);
            if (result.insertErrors?.length) allInsertErrors.push(...result.insertErrors);
            if (result.validCategories?.length) validCategories = result.validCategories;
            
            console.log(`[IMPORT] Chunk ${chunkIndex} completed: ${result.imported} imported`);
          }
        } catch (chunkError: any) {
          const errorMsg = chunkError.message || 'Request failed after retries';
          console.error(`[IMPORT] Chunk ${chunkIndex} failed after retries:`, chunkError);
          allParseErrors.push(`Chunk ${chunkIndex}: ${errorMsg}`);
          failedChunks++;
          // Continue to next chunk instead of stopping
        }
        
        // Update progress
        const percentage = Math.round((chunkIndex / totalChunks) * 100);
        setImportProgress({ current: chunkIndex, total: totalChunks, percentage });
        
        // Add delay between chunks to prevent overwhelming the server
        if (i + CHUNK_SIZE < dataLines.length) {
          await new Promise(resolve => setTimeout(resolve, DELAY_BETWEEN_CHUNKS));
        }
      }
      
      // Set aggregated final result
      const finalResult: ImportResult = {
        success: totalImported > 0,
        imported: totalImported,
        total: dataLines.length,
        skippedDuplicates: totalSkippedDuplicates,
        duplicates: allDuplicates.slice(0, 100), // Limit to first 100
        invalidCategories: totalInvalidCategories,
        categoryErrors: allCategoryErrors.slice(0, 50),
        parseErrors: allParseErrors.slice(0, 50),
        insertErrors: allInsertErrors.slice(0, 50),
        validCategories
      };
      
      setImportResult(finalResult);

      if (totalImported > 0) {
        if (failedChunks > 0) {
          toast.warning(`Imported ${totalImported} leads (${failedChunks} chunks failed)`);
        } else {
          toast.success(`Successfully imported ${totalImported} leads`);
        }
      } else {
        toast.error("No leads were imported");
      }
    } catch (error: any) {
      console.error("Upload error:", error);
      toast.error(error.message || "Failed to import CSV");
      setImportResult({
        success: false,
        imported: 0,
        total: totalRows,
        skippedDuplicates: 0,
        duplicates: [],
        invalidCategories: 0,
        categoryErrors: [],
        parseErrors: [error.message || "Unknown error occurred"],
        insertErrors: []
      });
    } finally {
      setIsImporting(false);
    }
  };

  const handleStartOver = () => {
    setCsvData("");
    setCsvHeaders([]);
    setCsvPreviewData([]);
    setFileName("");
    setTotalRows(0);
    setColumnMapping({
      name: -1,
      category: -1,
      website: -1,
      decision_maker_name: -1,
      decision_maker_email: -1,
      region: -1,
      decision_maker_title: -1
    });
    setImportResult(null);
    setCurrentStep("upload");
  };

  const getMappedPreview = () => {
    return csvPreviewData.map(row => ({
      name: columnMapping.name >= 0 ? row[columnMapping.name] : "-",
      category: columnMapping.category >= 0 ? row[columnMapping.category] : "-",
      website: columnMapping.website >= 0 ? row[columnMapping.website] : "-",
      contact: columnMapping.decision_maker_name >= 0 ? row[columnMapping.decision_maker_name] : "-",
      email: columnMapping.decision_maker_email >= 0 ? row[columnMapping.decision_maker_email] : "-",
      region: columnMapping.region >= 0 ? row[columnMapping.region] : "-",
      title: columnMapping.decision_maker_title >= 0 ? row[columnMapping.decision_maker_title] : "-"
    }));
  };

  const getStepProgress = () => {
    switch (currentStep) {
      case "upload": return 0;
      case "map": return 50;
      case "import": return 100;
    }
  };

  const canProceedToImport = columnMapping.name >= 0 && columnMapping.category >= 0;

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/admin")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <FileUp className="h-6 w-6 text-primary" />
              Import Leads
            </h1>
            <p className="text-muted-foreground">Upload and map CSV data to import leads</p>
          </div>
        </div>

        {/* Progress Steps */}
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-4">
              <div className="flex justify-between text-sm font-medium">
                <span className={currentStep === "upload" ? "text-primary" : "text-muted-foreground"}>
                  1. Upload CSV
                </span>
                <span className={currentStep === "map" ? "text-primary" : "text-muted-foreground"}>
                  2. Map Columns
                </span>
                <span className={currentStep === "import" ? "text-primary" : "text-muted-foreground"}>
                  3. Import
                </span>
              </div>
              <Progress value={getStepProgress()} className="h-2" />
            </div>
          </CardContent>
        </Card>

        {/* Step 1: Upload */}
        {currentStep === "upload" && (
          <Card>
            <CardHeader>
              <CardTitle>Upload CSV File</CardTitle>
              <CardDescription>
                Drag and drop a CSV file or click to browse. The file should contain brand data with columns for name, category, contact info, etc.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                className={`
                  border-2 border-dashed rounded-lg p-12 text-center transition-colors cursor-pointer
                  ${isDragOver ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-primary/50"}
                `}
                onClick={() => document.getElementById("csv-file-input")?.click()}
              >
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleFileInputChange}
                  className="hidden"
                  id="csv-file-input"
                />
                <Upload className={`h-12 w-12 mx-auto mb-4 ${isDragOver ? "text-primary" : "text-muted-foreground"}`} />
                <p className="text-lg font-medium mb-2">
                  {isDragOver ? "Drop your CSV file here" : "Drop CSV file here or click to upload"}
                </p>
                <p className="text-sm text-muted-foreground">
                  Supports .csv files up to 10MB
                </p>
              </div>

              <div className="mt-6 p-4 bg-muted/50 rounded-lg">
                <p className="text-sm font-medium mb-2">Expected columns:</p>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="default">Brand Name *</Badge>
                  <Badge variant="default">Category *</Badge>
                  <Badge variant="outline">Company URL</Badge>
                  <Badge variant="outline">Contact Name</Badge>
                  <Badge variant="outline">Email</Badge>
                  <Badge variant="outline">Region</Badge>
                  <Badge variant="outline">Title/Position</Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  * Required fields
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 2: Map Columns */}
        {currentStep === "map" && (
          <div className="space-y-6">
            {/* File Info */}
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-lg bg-primary/10">
                    <FileText className="h-6 w-6 text-primary" />
                  </div>
                  <div className="flex-1">
                    <p className="font-medium">{fileName}</p>
                    <p className="text-sm text-muted-foreground">{totalRows} rows detected</p>
                  </div>
                  <Button variant="outline" size="sm" onClick={handleStartOver}>
                    Upload Different File
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* CSV Headers */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Detected CSV Headers</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {csvHeaders.map((header, idx) => (
                    <Badge key={idx} variant="secondary">
                      {header}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Column Mapping */}
            <Card>
              <CardHeader>
                <CardTitle>Map Columns to Fields</CardTitle>
                <CardDescription>
                  Match your CSV columns to the database fields. We've auto-detected some mappings for you.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {/* Required Fields */}
                  <div className="space-y-2">
                    <Label className="flex items-center gap-1">
                      Brand Name <span className="text-destructive">*</span>
                      {columnMapping.name >= 0 && <Check className="h-4 w-4 text-green-500" />}
                    </Label>
                    <Select 
                      value={columnMapping.name >= 0 ? columnMapping.name.toString() : "none"}
                      onValueChange={(v) => updateColumnMapping("name", v)}
                    >
                      <SelectTrigger className={columnMapping.name >= 0 ? "border-green-500" : ""}>
                        <SelectValue placeholder="Select column" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">-- Select --</SelectItem>
                        {csvHeaders.map((h, i) => (
                          <SelectItem key={i} value={i.toString()}>{h}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="flex items-center gap-1">
                      Category <span className="text-destructive">*</span>
                      {columnMapping.category >= 0 && <Check className="h-4 w-4 text-green-500" />}
                    </Label>
                    <Select 
                      value={columnMapping.category >= 0 ? columnMapping.category.toString() : "none"}
                      onValueChange={(v) => updateColumnMapping("category", v)}
                    >
                      <SelectTrigger className={columnMapping.category >= 0 ? "border-green-500" : ""}>
                        <SelectValue placeholder="Select column" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">-- Select --</SelectItem>
                        {csvHeaders.map((h, i) => (
                          <SelectItem key={i} value={i.toString()}>{h}</SelectItem>
                        ))}
                      </SelectContent>
                  </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="flex items-center gap-1">
                      Company URL
                      {columnMapping.website >= 0 && <Check className="h-4 w-4 text-green-500" />}
                    </Label>
                    <Select 
                      value={columnMapping.website >= 0 ? columnMapping.website.toString() : "none"}
                      onValueChange={(v) => updateColumnMapping("website", v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Not mapped" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">-- Not mapped --</SelectItem>
                        {csvHeaders.map((h, i) => (
                          <SelectItem key={i} value={i.toString()}>{h}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="flex items-center gap-1">
                      Contact Name
                      {columnMapping.decision_maker_name >= 0 && <Check className="h-4 w-4 text-green-500" />}
                    </Label>
                    <Select 
                      value={columnMapping.decision_maker_name >= 0 ? columnMapping.decision_maker_name.toString() : "none"}
                      onValueChange={(v) => updateColumnMapping("decision_maker_name", v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Not mapped" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">-- Not mapped --</SelectItem>
                        {csvHeaders.map((h, i) => (
                          <SelectItem key={i} value={i.toString()}>{h}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="flex items-center gap-1">
                      Email
                      {columnMapping.decision_maker_email >= 0 && <Check className="h-4 w-4 text-green-500" />}
                    </Label>
                    <Select 
                      value={columnMapping.decision_maker_email >= 0 ? columnMapping.decision_maker_email.toString() : "none"}
                      onValueChange={(v) => updateColumnMapping("decision_maker_email", v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Not mapped" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">-- Not mapped --</SelectItem>
                        {csvHeaders.map((h, i) => (
                          <SelectItem key={i} value={i.toString()}>{h}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="flex items-center gap-1">
                      Region
                      {columnMapping.region >= 0 && <Check className="h-4 w-4 text-green-500" />}
                    </Label>
                    <Select 
                      value={columnMapping.region >= 0 ? columnMapping.region.toString() : "none"}
                      onValueChange={(v) => updateColumnMapping("region", v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Not mapped" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">-- Not mapped --</SelectItem>
                        {csvHeaders.map((h, i) => (
                          <SelectItem key={i} value={i.toString()}>{h}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="flex items-center gap-1">
                      Title/Position
                      {columnMapping.decision_maker_title >= 0 && <Check className="h-4 w-4 text-green-500" />}
                    </Label>
                    <Select 
                      value={columnMapping.decision_maker_title >= 0 ? columnMapping.decision_maker_title.toString() : "none"}
                      onValueChange={(v) => updateColumnMapping("decision_maker_title", v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Not mapped" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">-- Not mapped --</SelectItem>
                        {csvHeaders.map((h, i) => (
                          <SelectItem key={i} value={i.toString()}>{h}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Mapped Data Preview */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Preview Mapped Data</CardTitle>
                <CardDescription>
                  This is how your data will be imported based on the column mapping above.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Brand Name</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Website</TableHead>
                        <TableHead>Contact</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Region</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {getMappedPreview().map((row, idx) => (
                        <TableRow key={idx}>
                          <TableCell className="font-medium">{row.name}</TableCell>
                          <TableCell>
                            <Badge variant="outline">{row.category}</Badge>
                          </TableCell>
                          <TableCell className="text-sm max-w-[200px] truncate">
                            {row.website !== "-" ? (
                              <a href={row.website.startsWith('http') ? row.website : `https://${row.website}`} 
                                 target="_blank" 
                                 rel="noopener noreferrer"
                                 className="text-primary hover:underline">
                                {row.website}
                              </a>
                            ) : "-"}
                          </TableCell>
                          <TableCell>
                            {row.contact !== "-" && (
                              <div className="text-sm">
                                <p>{row.contact}</p>
                                {row.title !== "-" && (
                                  <p className="text-muted-foreground text-xs">{row.title}</p>
                                )}
                              </div>
                            )}
                            {row.contact === "-" && "-"}
                          </TableCell>
                          <TableCell className="text-sm">{row.email}</TableCell>
                          <TableCell className="text-sm">{row.region}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                {totalRows > csvPreviewData.length && (
                  <p className="text-sm text-muted-foreground mt-2 text-center">
                    Showing {csvPreviewData.length} of {totalRows} rows
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Valid Categories */}
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">
                  <span className="font-medium">Valid Categories:</span> {CATEGORIES.join(", ")}
                </p>
              </CardContent>
            </Card>

            {/* Actions */}
            <div className="flex justify-between">
              <Button variant="outline" onClick={handleStartOver}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Start Over
              </Button>
              <Button onClick={handleImport} disabled={!canProceedToImport}>
                Import {totalRows} Leads
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </div>
          </div>
        )}

        {/* Step 3: Import Results */}
        {currentStep === "import" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Import Results
              </CardTitle>
              <CardDescription>
                Summary of your lead import
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isImporting ? (
                <div className="py-12 text-center space-y-4">
                  <RefreshCw className="h-12 w-12 animate-spin mx-auto text-primary" />
                  <div>
                    <p className="text-lg font-medium">Importing leads...</p>
                    {importProgress.total > 1 && (
                      <p className="text-sm text-muted-foreground">
                        Processing batch {importProgress.current} of {importProgress.total}
                      </p>
                    )}
                    {importProgress.total <= 1 && (
                      <p className="text-sm text-muted-foreground">This may take a moment</p>
                    )}
                  </div>
                  {importProgress.total > 1 && (
                    <div className="max-w-md mx-auto space-y-2">
                      <Progress value={importProgress.percentage} className="h-2" />
                      <p className="text-xs text-muted-foreground">{importProgress.percentage}% complete</p>
                    </div>
                  )}
                </div>
              ) : importResult ? (
                <div className="space-y-6">
                  {/* Summary Stats */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="flex items-center gap-3 p-4 rounded-lg bg-green-500/10 border border-green-500/20">
                      <CheckCircle2 className="h-6 w-6 text-green-500" />
                      <div>
                        <p className="text-sm text-muted-foreground">Imported</p>
                        <p className="text-2xl font-bold text-green-600">{importResult.imported}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-4 rounded-lg bg-muted border">
                      <FileText className="h-6 w-6 text-muted-foreground" />
                      <div>
                        <p className="text-sm text-muted-foreground">Total Rows</p>
                        <p className="text-2xl font-bold">{importResult.total}</p>
                      </div>
                    </div>
                    {importResult.skippedDuplicates > 0 && (
                      <div className="flex items-center gap-3 p-4 rounded-lg bg-yellow-500/10 border border-yellow-500/20">
                        <AlertTriangle className="h-6 w-6 text-yellow-500" />
                        <div>
                          <p className="text-sm text-muted-foreground">Duplicates</p>
                          <p className="text-2xl font-bold text-yellow-600">{importResult.skippedDuplicates}</p>
                        </div>
                      </div>
                    )}
                    {importResult.invalidCategories > 0 && (
                      <div className="flex items-center gap-3 p-4 rounded-lg bg-red-500/10 border border-red-500/20">
                        <XCircle className="h-6 w-6 text-red-500" />
                        <div>
                          <p className="text-sm text-muted-foreground">Invalid</p>
                          <p className="text-2xl font-bold text-red-600">{importResult.invalidCategories}</p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Error Details */}
                  <div className="space-y-2">
                    {importResult.skippedDuplicates > 0 && (
                      <Collapsible>
                        <CollapsibleTrigger asChild>
                          <Button variant="ghost" className="w-full justify-between p-3 h-auto bg-yellow-500/10 hover:bg-yellow-500/20 border border-yellow-500/20">
                            <div className="flex items-center gap-2">
                              <AlertTriangle className="h-4 w-4 text-yellow-600" />
                              <span className="text-sm">Duplicate Emails Skipped</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge variant="secondary">{importResult.skippedDuplicates}</Badge>
                              <ChevronDown className="h-4 w-4" />
                            </div>
                          </Button>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <ScrollArea className="h-[150px] mt-2 rounded border p-3">
                            <div className="space-y-1 text-sm text-muted-foreground">
                              {importResult.duplicates.map((msg, i) => (
                                <p key={i}>{msg}</p>
                              ))}
                            </div>
                          </ScrollArea>
                        </CollapsibleContent>
                      </Collapsible>
                    )}

                    {importResult.invalidCategories > 0 && (
                      <Collapsible>
                        <CollapsibleTrigger asChild>
                          <Button variant="ghost" className="w-full justify-between p-3 h-auto bg-red-500/10 hover:bg-red-500/20 border border-red-500/20">
                            <div className="flex items-center gap-2">
                              <XCircle className="h-4 w-4 text-red-600" />
                              <span className="text-sm">Invalid Categories</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge variant="destructive">{importResult.invalidCategories}</Badge>
                              <ChevronDown className="h-4 w-4" />
                            </div>
                          </Button>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <ScrollArea className="h-[150px] mt-2 rounded border p-3">
                            <div className="space-y-1 text-sm text-muted-foreground">
                              {importResult.categoryErrors.map((msg, i) => (
                                <p key={i}>{msg}</p>
                              ))}
                            </div>
                          </ScrollArea>
                        </CollapsibleContent>
                      </Collapsible>
                    )}

                    {importResult.parseErrors.length > 0 && (
                      <Collapsible>
                        <CollapsibleTrigger asChild>
                          <Button variant="ghost" className="w-full justify-between p-3 h-auto bg-red-500/10 hover:bg-red-500/20 border border-red-500/20">
                            <div className="flex items-center gap-2">
                              <XCircle className="h-4 w-4 text-red-600" />
                              <span className="text-sm">Parse Errors</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge variant="destructive">{importResult.parseErrors.length}</Badge>
                              <ChevronDown className="h-4 w-4" />
                            </div>
                          </Button>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <ScrollArea className="h-[150px] mt-2 rounded border p-3">
                            <div className="space-y-1 text-sm text-muted-foreground">
                              {importResult.parseErrors.map((msg, i) => (
                                <p key={i}>{msg}</p>
                              ))}
                            </div>
                          </ScrollArea>
                        </CollapsibleContent>
                      </Collapsible>
                    )}

                    {importResult.insertErrors.length > 0 && (
                      <Collapsible>
                        <CollapsibleTrigger asChild>
                          <Button variant="ghost" className="w-full justify-between p-3 h-auto bg-red-500/10 hover:bg-red-500/20 border border-red-500/20">
                            <div className="flex items-center gap-2">
                              <XCircle className="h-4 w-4 text-red-600" />
                              <span className="text-sm">Insert Errors</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge variant="destructive">{importResult.insertErrors.length}</Badge>
                              <ChevronDown className="h-4 w-4" />
                            </div>
                          </Button>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <ScrollArea className="h-[150px] mt-2 rounded border p-3">
                            <div className="space-y-1 text-sm text-muted-foreground">
                              {importResult.insertErrors.map((msg, i) => (
                                <p key={i}>{msg}</p>
                              ))}
                            </div>
                          </ScrollArea>
                        </CollapsibleContent>
                      </Collapsible>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex flex-col sm:flex-row gap-3">
                    <Button variant="outline" onClick={handleStartOver} className="flex-1">
                      <Upload className="h-4 w-4 mr-2" />
                      Import More Leads
                    </Button>
                    <Button onClick={() => navigate("/admin")} className="flex-1">
                      View Lead Pool
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </Button>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
};

export default AdminImportLeads;
