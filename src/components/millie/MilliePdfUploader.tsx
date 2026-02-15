import { useState, useRef } from 'react';
import { Upload, FileText, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';

interface MilliePdfUploaderProps {
  onTextExtracted: (text: string) => void;
  isLoading?: boolean;
}

export function MilliePdfUploader({ onTextExtracted, isLoading }: MilliePdfUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const file = e.dataTransfer.files[0];
    if (file) {
      await processFile(file);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await processFile(file);
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const result = reader.result as string;
        // Remove the data URL prefix (e.g., "data:application/pdf;base64,")
        const base64 = result.split(',')[1];
        resolve(base64);
      };
      reader.onerror = (error) => reject(error);
    });
  };

  const processFile = async (file: File) => {
    const validTypes = ['application/pdf', 'text/plain', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    
    if (!validTypes.includes(file.type) && !file.name.endsWith('.txt') && !file.name.endsWith('.pdf')) {
      toast.error('Please upload a PDF, DOC, DOCX, or TXT file');
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      toast.error('File size must be under 20MB');
      return;
    }

    setSelectedFile(file);
    setIsExtracting(true);

    try {
      let text = '';

      // Handle plain text files directly
      if (file.type === 'text/plain' || file.name.endsWith('.txt')) {
        text = await file.text();
      } else {
        // For PDF and Word documents, use the parse-document edge function
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          toast.error('Please log in to upload documents');
          setIsExtracting(false);
          setSelectedFile(null);
          return;
        }

        const fileBase64 = await fileToBase64(file);

        const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/parse-document`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            fileBase64,
            fileName: file.name,
            fileType: file.type,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          if (response.status === 429) {
            toast.error('Rate limits exceeded. Please try again later.');
          } else if (response.status === 402) {
            toast.error('AI credits depleted. Please add credits to continue.');
          } else {
            toast.error(errorData.error || 'Failed to extract text from document');
          }
          setIsExtracting(false);
          setSelectedFile(null);
          return;
        }

        const data = await response.json();
        text = data.text || '';

        if (!text || text.length < 50) {
          toast.error('Could not extract enough text from document. Try copying and pasting the text directly.');
          setIsExtracting(false);
          setSelectedFile(null);
          return;
        }
      }

      if (text.trim()) {
        onTextExtracted(text.trim());
        toast.success('Contract text extracted. Analyzing...');
      } else {
        toast.error('Could not extract text. Try pasting the contract directly.');
      }
    } catch (error) {
      console.error('Error processing file:', error);
      toast.error('Failed to process file. Try pasting the contract text directly.');
    } finally {
      setIsExtracting(false);
    }
  };

  const clearFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-3">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.txt,.doc,.docx"
        onChange={handleFileSelect}
        className="hidden"
      />

      {selectedFile ? (
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <FileText className="h-8 w-8 text-primary" />
              <div>
                <p className="font-medium text-sm">{selectedFile.name}</p>
                <p className="text-xs text-muted-foreground">
                  {(selectedFile.size / 1024).toFixed(1)} KB
                </p>
              </div>
            </div>
            {isExtracting || isLoading ? (
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
            ) : (
              <Button variant="ghost" size="icon" onClick={clearFile}>
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </Card>
      ) : (
        <Card
          className={cn(
            'border-2 border-dashed p-6 text-center cursor-pointer transition-colors',
            isDragging ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'
          )}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
          <p className="text-sm font-medium">Upload Contract</p>
          <p className="text-xs text-muted-foreground mt-1">
            PDF, DOC, DOCX, or TXT files up to 20MB
          </p>
        </Card>
      )}
    </div>
  );
}
