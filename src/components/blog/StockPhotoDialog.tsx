import { useState, useCallback } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Search, Loader2, ImageOff } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';

interface StockPhoto {
  id: string;
  url: string;
  thumbnailUrl: string;
  photographer: string;
  photographerUrl: string;
  source: 'unsplash' | 'pexels';
}

interface StockPhotoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInsert: (url: string, alt: string) => void;
}

const StockPhotoDialog = ({ open, onOpenChange, onInsert }: StockPhotoDialogProps) => {
  const [provider, setProvider] = useState<'unsplash' | 'pexels'>('unsplash');
  const [searchQuery, setSearchQuery] = useState('');
  const [photos, setPhotos] = useState<StockPhoto[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [selectedPhoto, setSelectedPhoto] = useState<StockPhoto | null>(null);
  const [altText, setAltText] = useState('');

  const debouncedQuery = useDebouncedValue(searchQuery, 500);

  const searchPhotos = useCallback(async (query: string, pageNum: number, append: boolean = false) => {
    if (!query.trim()) return;

    setIsLoading(true);
    setHasSearched(true);

    try {
      const { data, error } = await supabase.functions.invoke('search-stock-photos', {
        body: { query, provider, page: pageNum, per_page: 15 },
      });

      if (error) throw error;

      if (append) {
        setPhotos(prev => [...prev, ...data.photos]);
      } else {
        setPhotos(data.photos);
      }
      setTotalPages(data.totalPages);
    } catch (error) {
      console.error('Error searching photos:', error);
      toast.error('Failed to search photos. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [provider]);

  const handleSearch = useCallback(() => {
    if (searchQuery.trim()) {
      setPage(1);
      searchPhotos(searchQuery, 1, false);
    }
  }, [searchQuery, searchPhotos]);

  const handleLoadMore = useCallback(() => {
    const nextPage = page + 1;
    setPage(nextPage);
    searchPhotos(searchQuery, nextPage, true);
  }, [page, searchQuery, searchPhotos]);

  const handleProviderChange = (newProvider: string) => {
    setProvider(newProvider as 'unsplash' | 'pexels');
    setPhotos([]);
    setHasSearched(false);
    setPage(1);
    if (searchQuery.trim()) {
      setTimeout(() => searchPhotos(searchQuery, 1, false), 100);
    }
  };

  const handlePhotoSelect = (photo: StockPhoto) => {
    setSelectedPhoto(photo);
    setAltText('');
  };

  const handleInsert = () => {
    if (selectedPhoto) {
      onInsert(selectedPhoto.url, altText || `Photo by ${selectedPhoto.photographer}`);
      handleClose();
    }
  };

  const handleClose = () => {
    setSearchQuery('');
    setPhotos([]);
    setHasSearched(false);
    setPage(1);
    setSelectedPhoto(null);
    setAltText('');
    onOpenChange(false);
  };

  const handleBackToGrid = () => {
    setSelectedPhoto(null);
    setAltText('');
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>
            {selectedPhoto ? 'Add Image Alt Text' : 'Stock Photos'}
          </DialogTitle>
        </DialogHeader>

        {selectedPhoto ? (
          // Alt text selection view
          <div className="space-y-4 flex-1 overflow-auto">
            <div className="relative aspect-video bg-muted rounded-lg overflow-hidden">
              <img
                src={selectedPhoto.thumbnailUrl}
                alt={`Photo by ${selectedPhoto.photographer}`}
                className="w-full h-full object-contain"
              />
            </div>
            
            <p className="text-sm text-muted-foreground">
              Photo by{' '}
              <a
                href={selectedPhoto.photographerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline"
              >
                {selectedPhoto.photographer}
              </a>{' '}
              on {selectedPhoto.source === 'unsplash' ? 'Unsplash' : 'Pexels'}
            </p>

            <div className="space-y-2">
              <label htmlFor="stock-alt-text" className="text-sm font-medium">
                Alt Text (for SEO & accessibility)
              </label>
              <Input
                id="stock-alt-text"
                placeholder="Describe the image..."
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleInsert()}
              />
              <p className="text-xs text-muted-foreground">
                Provide a brief description of the image for screen readers and search engines.
              </p>
            </div>

            <div className="flex gap-2 justify-end pt-4">
              <Button variant="outline" onClick={handleBackToGrid}>
                Back
              </Button>
              <Button onClick={handleInsert}>
                Insert Image
              </Button>
            </div>
          </div>
        ) : (
          // Search and grid view
          <div className="flex-1 flex flex-col overflow-hidden">
            <Tabs value={provider} onValueChange={handleProviderChange} className="flex-1 flex flex-col">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="unsplash">Unsplash</TabsTrigger>
                <TabsTrigger value="pexels">Pexels</TabsTrigger>
              </TabsList>

              <div className="flex gap-2 mt-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search photos..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                    className="pl-10"
                  />
                </div>
                <Button onClick={handleSearch} disabled={isLoading || !searchQuery.trim()}>
                  {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Search'}
                </Button>
              </div>

              <TabsContent value={provider} className="flex-1 mt-4 min-h-0">
                <ScrollArea className="h-[50vh]">
                  {isLoading && photos.length === 0 ? (
                    <div className="flex items-center justify-center h-64">
                      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                  ) : photos.length > 0 ? (
                    <div className="space-y-4 pr-4">
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                        {photos.map((photo) => (
                          <button
                            key={photo.id}
                            onClick={() => handlePhotoSelect(photo)}
                            className="relative aspect-[4/3] bg-muted rounded-lg overflow-hidden group hover:ring-2 hover:ring-primary transition-all focus:outline-none focus:ring-2 focus:ring-primary"
                          >
                            <img
                              src={photo.thumbnailUrl}
                              alt={`Photo by ${photo.photographer}`}
                              className="w-full h-full object-cover"
                              loading="lazy"
                            />
                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                              <p className="text-xs text-white truncate">
                                {photo.photographer}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>

                      {page < totalPages && (
                        <div className="flex justify-center pb-4">
                          <Button
                            variant="outline"
                            onClick={handleLoadMore}
                            disabled={isLoading}
                          >
                            {isLoading ? (
                              <Loader2 className="h-4 w-4 animate-spin mr-2" />
                            ) : null}
                            Load More
                          </Button>
                        </div>
                      )}
                    </div>
                  ) : hasSearched ? (
                    <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
                      <ImageOff className="h-12 w-12 mb-4" />
                      <p className="text-lg font-medium">No photos found</p>
                      <p className="text-sm">Try a different search term</p>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
                      <Search className="h-12 w-12 mb-4" />
                      <p className="text-lg font-medium">Search for photos</p>
                      <p className="text-sm">
                        Enter a keyword to find free stock photos from {provider === 'unsplash' ? 'Unsplash' : 'Pexels'}
                      </p>
                    </div>
                  )}
                </ScrollArea>
              </TabsContent>
            </Tabs>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default StockPhotoDialog;
