import { useState, useRef, useEffect } from "react";
import { Label } from "@/components/ui/label";
import { Upload, X, Play, Check, Image as ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface CampaignContentProps {
  formData: any;
  setFormData: (data: any) => void;
}

interface UploadedFile {
  file: File;
  preview: string;
  uploading: boolean;
  url?: string;
}

interface ExistingContent {
  id: string;
  title: string;
  url: string;
  thumbnail_url: string | null;
  content_type: string;
}

const CampaignContent = ({ formData, setFormData }: CampaignContentProps) => {
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [existingContent, setExistingContent] = useState<ExistingContent[]>([]);
  const [selectedExisting, setSelectedExisting] = useState<string[]>(formData.portfolioContent || []);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchExistingContent();
  }, []);

  useEffect(() => {
    // Update formData when selections change
    const allUrls = [
      ...uploadedFiles.filter(f => f.url).map(f => f.url!),
      ...selectedExisting
    ];
    setFormData({ ...formData, portfolioContent: allUrls });
  }, [uploadedFiles, selectedExisting]);

  const fetchExistingContent = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from('content')
      .select('id, title, url, thumbnail_url, content_type')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    setExistingContent(data || []);
  };

  const validateFile = (file: File): boolean => {
    if (file.size > 50 * 1024 * 1024) {
      toast.error(`${file.name} is too large. Max 50MB.`);
      return false;
    }

    const allowedTypes = ['video/mp4', 'video/quicktime', 'video/webm', 'video/mov', 'image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      toast.error(`${file.name} is not a supported format.`);
      return false;
    }

    return true;
  };

  const uploadFile = async (file: File): Promise<string | null> => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    const fileExt = file.name.split('.').pop();
    const fileName = `${user.id}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

    const { data, error } = await supabase.storage
      .from('content-uploads')
      .upload(fileName, file);

    if (error) {
      console.error('Upload error:', error);
      toast.error(`Failed to upload ${file.name}`);
      return null;
    }

    // Generate signed URL (valid for 1 year for stored content)
    const { data: signedData, error: signError } = await supabase.storage
      .from('content-uploads')
      .createSignedUrl(data.path, 60 * 60 * 24 * 365);

    if (signError) {
      console.error('Signed URL error:', signError);
      return null;
    }

    return signedData.signedUrl;
  };

  const handleFileSelect = async (files: FileList | null) => {
    if (!files) return;

    const validFiles: UploadedFile[] = [];
    
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (validateFile(file)) {
        validFiles.push({
          file,
          preview: URL.createObjectURL(file),
          uploading: true
        });
      }
    }

    setUploadedFiles(prev => [...prev, ...validFiles]);

    // Upload files
    for (let i = 0; i < validFiles.length; i++) {
      const uploadedFile = validFiles[i];
      const url = await uploadFile(uploadedFile.file);
      
      setUploadedFiles(prev => prev.map(f => 
        f.preview === uploadedFile.preview 
          ? { ...f, uploading: false, url: url || undefined }
          : f
      ));
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleFileSelect(e.target.files);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFileSelect(e.dataTransfer.files);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const removeUploadedFile = (preview: string) => {
    setUploadedFiles(prev => {
      const file = prev.find(f => f.preview === preview);
      if (file) {
        URL.revokeObjectURL(file.preview);
      }
      return prev.filter(f => f.preview !== preview);
    });
  };

  const toggleExistingContent = (url: string) => {
    setSelectedExisting(prev => 
      prev.includes(url) 
        ? prev.filter(u => u !== url)
        : [...prev, url]
    );
  };

  const isVideo = (file: File | string) => {
    if (typeof file === 'string') {
      return file.match(/\.(mp4|mov|webm)$/i);
    }
    return file.type.startsWith('video/');
  };

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div>
          <Label>
            Portfolio Content <span className="text-muted-foreground text-sm font-normal">(Optional)</span>
          </Label>
          <p className="text-sm text-muted-foreground mt-1">Upload examples of your best work (images, videos) - you can skip this step</p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="video/mp4,video/quicktime,video/webm,video/mov,image/jpeg,image/png,image/webp"
          multiple
          onChange={handleInputChange}
          className="hidden"
        />

        <div 
          onClick={() => fileInputRef.current?.click()}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={`border-2 border-dashed rounded-lg p-12 text-center cursor-pointer transition-colors ${
            isDragging 
              ? 'border-primary bg-primary/10' 
              : 'border-primary/30 bg-gradient-hero/20 hover:border-primary/50'
          }`}
        >
          <Upload className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
          <h3 className="text-lg font-semibold mb-2">Drag and drop files here, or click to browse</h3>
          <p className="text-sm text-muted-foreground mb-6">Supports: JPG, PNG, MP4, MOV (Max 50MB per file)</p>
          <Button type="button" className="bg-primary">Browse Files</Button>
        </div>

        {/* Uploaded Files Preview */}
        {uploadedFiles.length > 0 && (
          <div className="space-y-2">
            <Label>Uploaded Files</Label>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {uploadedFiles.map((file, index) => (
                <div key={file.preview} className="relative aspect-video rounded-lg overflow-hidden border border-border">
                  {isVideo(file.file) ? (
                    <div className="w-full h-full bg-muted flex items-center justify-center">
                      <video src={file.preview} className="w-full h-full object-cover" />
                      <Play className="absolute h-8 w-8 text-foreground" />
                    </div>
                  ) : (
                    <img src={file.preview} alt="" className="w-full h-full object-cover" />
                  )}
                  
                  {file.uploading && (
                    <div className="absolute inset-0 bg-background/80 flex items-center justify-center">
                      <div className="animate-spin rounded-full h-6 w-6 border-2 border-primary border-t-transparent" />
                    </div>
                  )}
                  
                  {!file.uploading && (
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      className="absolute top-1 right-1 h-6 w-6"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeUploadedFile(file.preview);
                      }}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Existing Content Library */}
        {existingContent.length > 0 && (
          <div className="space-y-3 pt-4 border-t border-border">
            <Label>Or select from your Content Library</Label>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {existingContent.map((item) => {
                const isSelected = selectedExisting.includes(item.url);
                const itemIsVideo = item.content_type === 'video' || item.content_type === 'reel';
                
                return (
                  <Card
                    key={item.id}
                    onClick={() => toggleExistingContent(item.url)}
                    className={`relative aspect-video cursor-pointer overflow-hidden transition-all ${
                      isSelected ? 'ring-2 ring-primary' : 'hover:ring-1 hover:ring-primary/50'
                    }`}
                  >
                    {item.thumbnail_url || !itemIsVideo ? (
                      <img 
                        src={item.thumbnail_url || item.url} 
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-muted flex items-center justify-center">
                        <Play className="h-8 w-8 text-muted-foreground" />
                      </div>
                    )}
                    
                    {isSelected && (
                      <div className="absolute inset-0 bg-primary/20 flex items-center justify-center">
                        <div className="bg-primary rounded-full p-1">
                          <Check className="h-4 w-4 text-primary-foreground" />
                        </div>
                      </div>
                    )}
                    
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-background/80 to-transparent p-2">
                      <p className="text-xs truncate">{item.title}</p>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        <p className="text-sm text-muted-foreground">
          💡 Tip: You can also add portfolio content from your <span className="text-primary">Content</span> page
        </p>
      </div>
    </div>
  );
};

export default CampaignContent;
