import { useEditor, EditorContent, Extension } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Link from '@tiptap/extension-link';
import Youtube from '@tiptap/extension-youtube';
import Placeholder from '@tiptap/extension-placeholder';
import { RawHtml } from './extensions/RawHtmlExtension';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { 
  Bold, Italic, Strikethrough, Code, List, ListOrdered, 
  Quote, Heading1, Heading2, Heading3, Image as ImageIcon,
  Link as LinkIcon, Youtube as YoutubeIcon, Undo, Redo, 
  Minus, AlignLeft, ChevronsUpDown, Table, ImagePlus
} from 'lucide-react';
import TableInsertDialog, { TableEditData, parseTableHtml } from './TableInsertDialog';
import StockPhotoDialog from './StockPhotoDialog';
import { useState, useCallback, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

// Custom Line Height Extension
const LineHeight = Extension.create({
  name: 'lineHeight',

  addOptions() {
    return {
      types: ['paragraph', 'heading'],
      defaultLineHeight: '1.5',
    };
  },

  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          lineHeight: {
            default: this.options.defaultLineHeight,
            parseHTML: element => element.style.lineHeight || this.options.defaultLineHeight,
            renderHTML: attributes => {
              if (!attributes.lineHeight) {
                return {};
              }
              return {
                style: `line-height: ${attributes.lineHeight}`,
              };
            },
          },
        },
      },
    ];
  },
});

// Helper function to set line height
const setLineHeight = (editor: any, lineHeight: string) => {
  editor.chain().focus().updateAttributes('paragraph', { lineHeight }).run();
  editor.chain().focus().updateAttributes('heading', { lineHeight }).run();
};

// Line height options
const LINE_HEIGHT_OPTIONS = [
  { label: 'Tight', value: '1.25' },
  { label: 'Normal', value: '1.5' },
  { label: 'Relaxed', value: '1.75' },
  { label: 'Loose', value: '2' },
  { label: 'Extra Loose', value: '2.5' },
];


interface RichTextEditorProps {
  content: string;
  onChange: (content: string) => void;
  placeholder?: string;
}

const RichTextEditor = ({ content, onChange, placeholder = "Start writing your blog post..." }: RichTextEditorProps) => {
  const [linkUrl, setLinkUrl] = useState('');
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [youtubeDialogOpen, setYoutubeDialogOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [imageDialogOpen, setImageDialogOpen] = useState(false);
  const [pendingImageFile, setPendingImageFile] = useState<File | null>(null);
  const [imageAltText, setImageAltText] = useState('');
  const [editImageDialogOpen, setEditImageDialogOpen] = useState(false);
  const [editingImageAlt, setEditingImageAlt] = useState('');
  const [selectedImagePos, setSelectedImagePos] = useState<number | null>(null);
  const [tableDialogOpen, setTableDialogOpen] = useState(false);
  const [stockPhotoDialogOpen, setStockPhotoDialogOpen] = useState(false);
  const [editingTableData, setEditingTableData] = useState<TableEditData | null>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3],
        },
      }),
      Image.configure({
        HTMLAttributes: {
          class: 'max-w-full h-auto rounded-lg my-4',
        },
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: 'text-primary underline hover:no-underline',
        },
      }),
      Youtube.configure({
        width: 640,
        height: 360,
        HTMLAttributes: {
          class: 'w-full aspect-video rounded-lg my-4',
        },
      }),
      Placeholder.configure({
        placeholder,
      }),
      LineHeight,
      RawHtml,
    ],
    content,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
    editorProps: {
      attributes: {
        class: 'prose prose-lg max-w-none min-h-[400px] focus:outline-none p-4',
      },
    },
  });

  // Track image selection for editing
  useEffect(() => {
    if (!editor) return;

    const handleSelectionUpdate = () => {
      const { state } = editor;
      const { from } = state.selection;
      const node = state.doc.nodeAt(from);
      
      if (node?.type.name === 'image') {
        setSelectedImagePos(from);
      } else {
        setSelectedImagePos(null);
      }
    };

    editor.on('selectionUpdate', handleSelectionUpdate);
    return () => {
      editor.off('selectionUpdate', handleSelectionUpdate);
    };
  }, [editor]);

  // Listen for edit table events from RawHtml nodes
  useEffect(() => {
    const handleEditTable = (e: Event) => {
      const customEvent = e as CustomEvent<{ content: string; pos: number }>;
      const { content, pos } = customEvent.detail;
      const parsedData = parseTableHtml(content);
      setEditingTableData({ ...parsedData, position: pos });
      setTableDialogOpen(true);
    };
    
    window.addEventListener('editRawHtmlTable', handleEditTable);
    return () => window.removeEventListener('editRawHtmlTable', handleEditTable);
  }, []);

  useEffect(() => {
    if (editor && content !== editor.getHTML()) {
      editor.commands.setContent(content);
    }
  }, [content, editor]);

  const handleImageUpload = useCallback(async (file: File, altText: string) => {
    if (!editor) return;

    setIsUploading(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `blog/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('blog-images')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('blog-images')
        .getPublicUrl(filePath);

      editor.chain().focus().setImage({ src: publicUrl, alt: altText || file.name }).run();
      toast.success('Image uploaded successfully');
    } catch (error) {
      console.error('Error uploading image:', error);
      toast.error('Failed to upload image');
    } finally {
      setIsUploading(false);
    }
  }, [editor]);

  const handleImageButtonClick = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        setPendingImageFile(file);
        setImageAltText('');
        setImageDialogOpen(true);
      }
    };
    input.click();
  };

  const confirmImageUpload = useCallback(() => {
    if (pendingImageFile) {
      handleImageUpload(pendingImageFile, imageAltText);
      setPendingImageFile(null);
      setImageAltText('');
      setImageDialogOpen(false);
    }
  }, [pendingImageFile, imageAltText, handleImageUpload]);

  const openEditImageDialog = useCallback(() => {
    if (!editor || selectedImagePos === null) return;
    
    const node = editor.state.doc.nodeAt(selectedImagePos);
    if (node?.type.name === 'image') {
      setEditingImageAlt(node.attrs.alt || '');
      setEditImageDialogOpen(true);
    }
  }, [editor, selectedImagePos]);

  const updateImageAlt = useCallback(() => {
    if (!editor || selectedImagePos === null) return;
    
    const { tr } = editor.state;
    const node = editor.state.doc.nodeAt(selectedImagePos);
    
    if (node?.type.name === 'image') {
      tr.setNodeMarkup(selectedImagePos, undefined, {
        ...node.attrs,
        alt: editingImageAlt,
      });
      editor.view.dispatch(tr);
      toast.success('Alt text updated');
    }
    
    setEditImageDialogOpen(false);
    setEditingImageAlt('');
  }, [editor, selectedImagePos, editingImageAlt]);

  const addLink = useCallback(() => {
    if (!editor || !linkUrl) return;
    
    if (linkUrl === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
    } else {
      editor.chain().focus().extendMarkRange('link').setLink({ href: linkUrl }).run();
    }
    setLinkUrl('');
    setLinkDialogOpen(false);
  }, [editor, linkUrl]);

  const addYoutubeVideo = useCallback(() => {
    if (!editor || !youtubeUrl) return;
    editor.commands.setYoutubeVideo({ src: youtubeUrl });
    setYoutubeUrl('');
    setYoutubeDialogOpen(false);
  }, [editor, youtubeUrl]);

  const handleTableInsert = useCallback((html: string) => {
    if (!editor) return;
    
    // Remove trailing empty paragraph from the generated HTML
    const cleanHtml = html.replace(/<p><\/p>$/, '');
    
    // Insert as rawHtml node to preserve the table structure
    editor.chain().focus().insertContent([
      {
        type: 'rawHtml',
        attrs: {
          content: cleanHtml,
        },
      },
      { type: 'paragraph' }, // Add paragraph after for continued typing
    ]).run();
    
    toast.success('Table inserted successfully');
    setEditingTableData(null);
  }, [editor]);

  const handleTableUpdate = useCallback((html: string, position: number) => {
    if (!editor) return;
    
    const cleanHtml = html.replace(/<p><\/p>$/, '');
    const { tr } = editor.state;
    const node = editor.state.doc.nodeAt(position);
    
    if (node?.type.name === 'rawHtml') {
      tr.setNodeMarkup(position, undefined, { content: cleanHtml });
      editor.view.dispatch(tr);
      toast.success('Table updated successfully');
    }
    
    setEditingTableData(null);
  }, [editor]);

  const handleStockPhotoInsert = useCallback((url: string, alt: string) => {
    if (!editor) return;
    editor.chain().focus().setImage({ src: url, alt }).run();
  }, [editor]);

  if (!editor) return null;

  const ToolbarButton = ({ onClick, active, disabled, children, title }: { 
    onClick: () => void; 
    active?: boolean; 
    disabled?: boolean;
    children: React.ReactNode;
    title: string;
  }) => (
    <Button
      type="button"
      variant={active ? "secondary" : "ghost"}
      size="sm"
      onClick={onClick}
      disabled={disabled}
      className="h-8 w-8 p-0"
      title={title}
    >
      {children}
    </Button>
  );

  return (
    <div className="border rounded-lg overflow-hidden bg-background flex flex-col max-h-[600px]">
      {/* Toolbar */}
      <div className="border-b bg-muted/50 p-2 flex flex-wrap gap-1 sticky top-0 z-10 shrink-0">
        <div className="flex items-center gap-1 border-r pr-2 mr-2">
          <ToolbarButton
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()}
            title="Undo"
          >
            <Undo className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().redo()}
            title="Redo"
          >
            <Redo className="h-4 w-4" />
          </ToolbarButton>
        </div>

        <div className="flex items-center gap-1 border-r pr-2 mr-2">
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
            active={editor.isActive('heading', { level: 1 })}
            title="Heading 1"
          >
            <Heading1 className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            active={editor.isActive('heading', { level: 2 })}
            title="Heading 2"
          >
            <Heading2 className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
            active={editor.isActive('heading', { level: 3 })}
            title="Heading 3"
          >
            <Heading3 className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().setParagraph().run()}
            active={editor.isActive('paragraph')}
            title="Paragraph"
          >
            <AlignLeft className="h-4 w-4" />
          </ToolbarButton>
        </div>

        <div className="flex items-center gap-1 border-r pr-2 mr-2">
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleBold().run()}
            active={editor.isActive('bold')}
            title="Bold"
          >
            <Bold className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleItalic().run()}
            active={editor.isActive('italic')}
            title="Italic"
          >
            <Italic className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleStrike().run()}
            active={editor.isActive('strike')}
            title="Strikethrough"
          >
            <Strikethrough className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleCode().run()}
            active={editor.isActive('code')}
            title="Inline Code"
          >
            <Code className="h-4 w-4" />
          </ToolbarButton>
        </div>

        <div className="flex items-center gap-1 border-r pr-2 mr-2">
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            active={editor.isActive('bulletList')}
            title="Bullet List"
          >
            <List className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            active={editor.isActive('orderedList')}
            title="Numbered List"
          >
            <ListOrdered className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            active={editor.isActive('blockquote')}
            title="Quote"
          >
            <Quote className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            onClick={() => editor.chain().focus().setHorizontalRule().run()}
            title="Horizontal Rule"
          >
            <Minus className="h-4 w-4" />
          </ToolbarButton>
        </div>

        <div className="flex items-center gap-1 border-r pr-2 mr-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 px-2 gap-1"
                title="Line Height"
              >
                <ChevronsUpDown className="h-4 w-4" />
                <span className="text-xs hidden sm:inline">Spacing</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {LINE_HEIGHT_OPTIONS.map((option) => (
                <DropdownMenuItem
                  key={option.value}
                  onClick={() => setLineHeight(editor, option.value)}
                  className="cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <span 
                      className="w-4 h-4 flex items-center justify-center text-xs"
                      style={{ lineHeight: option.value }}
                    >
                      Aa
                    </span>
                    {option.label}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex items-center gap-1">
          <Dialog open={linkDialogOpen} onOpenChange={setLinkDialogOpen}>
            <DialogTrigger asChild>
              <Button
                type="button"
                variant={editor.isActive('link') ? "secondary" : "ghost"}
                size="sm"
                className="h-8 w-8 p-0"
                title="Add Link"
              >
                <LinkIcon className="h-4 w-4" />
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Link</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <Input
                  placeholder="https://example.com"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addLink()}
                />
                <div className="flex gap-2 justify-end">
                  <Button variant="outline" onClick={() => setLinkDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={addLink}>Add Link</Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          <ToolbarButton
            onClick={handleImageButtonClick}
            disabled={isUploading}
            title="Upload Image"
          >
            <ImageIcon className="h-4 w-4" />
          </ToolbarButton>

          <Button
            type="button"
            variant={selectedImagePos !== null ? "secondary" : "ghost"}
            size="sm"
            className="h-8 px-2 gap-1 text-xs"
            onClick={openEditImageDialog}
            disabled={selectedImagePos === null}
            title="Edit Image Alt Text"
          >
            <ImageIcon className="h-3 w-3" />
            <span className="hidden sm:inline">Edit Alt</span>
          </Button>

          <Dialog open={imageDialogOpen} onOpenChange={(open) => {
            setImageDialogOpen(open);
            if (!open) {
              setPendingImageFile(null);
              setImageAltText('');
            }
          }}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Image Alt Text</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                {pendingImageFile && (
                  <p className="text-sm text-muted-foreground">
                    File: {pendingImageFile.name}
                  </p>
                )}
                <div className="space-y-2">
                  <label htmlFor="alt-text" className="text-sm font-medium">
                    Alt Text (for SEO & accessibility)
                  </label>
                  <Input
                    id="alt-text"
                    placeholder="Describe the image..."
                    value={imageAltText}
                    onChange={(e) => setImageAltText(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && confirmImageUpload()}
                  />
                  <p className="text-xs text-muted-foreground">
                    Provide a brief description of the image for screen readers and search engines.
                  </p>
                </div>
                <div className="flex gap-2 justify-end">
                  <Button variant="outline" onClick={() => {
                    setImageDialogOpen(false);
                    setPendingImageFile(null);
                    setImageAltText('');
                  }}>
                    Cancel
                  </Button>
                  <Button onClick={confirmImageUpload} disabled={isUploading}>
                    {isUploading ? 'Uploading...' : 'Upload Image'}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={youtubeDialogOpen} onOpenChange={setYoutubeDialogOpen}>
            <DialogTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0"
                title="Embed YouTube Video"
              >
                <YoutubeIcon className="h-4 w-4" />
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Embed YouTube Video</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <Input
                  placeholder="https://www.youtube.com/watch?v=..."
                  value={youtubeUrl}
                  onChange={(e) => setYoutubeUrl(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addYoutubeVideo()}
                />
                <div className="flex gap-2 justify-end">
                  <Button variant="outline" onClick={() => setYoutubeDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={addYoutubeVideo}>Embed Video</Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0"
            title="Insert Table"
            onClick={() => setTableDialogOpen(true)}
          >
            <Table className="h-4 w-4" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0"
            title="Stock Photos"
            onClick={() => setStockPhotoDialogOpen(true)}
          >
            <ImagePlus className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Table Insert Dialog */}
      <TableInsertDialog
        open={tableDialogOpen}
        onOpenChange={(open) => {
          setTableDialogOpen(open);
          if (!open) setEditingTableData(null);
        }}
        onInsert={handleTableInsert}
        editMode={!!editingTableData}
        initialData={editingTableData || undefined}
        onUpdate={handleTableUpdate}
      />

      {/* Stock Photo Dialog */}
      <StockPhotoDialog
        open={stockPhotoDialogOpen}
        onOpenChange={setStockPhotoDialogOpen}
        onInsert={handleStockPhotoInsert}
      />

      {/* Editor Content */}
      <div className="flex-1 overflow-y-auto min-h-0">
        <EditorContent editor={editor} />
      </div>

      <style>{`
        .ProseMirror p.is-editor-empty:first-child::before {
          content: attr(data-placeholder);
          float: left;
          color: hsl(var(--muted-foreground));
          pointer-events: none;
          height: 0;
        }
        .ProseMirror:focus {
          outline: none;
        }
        .ProseMirror h1 {
          font-size: 2rem;
          font-weight: 700;
          margin-top: 1.5rem;
          margin-bottom: 0.5rem;
        }
        .ProseMirror h2 {
          font-size: 1.5rem;
          font-weight: 600;
          margin-top: 1.25rem;
          margin-bottom: 0.5rem;
        }
        .ProseMirror h3 {
          font-size: 1.25rem;
          font-weight: 600;
          margin-top: 1rem;
          margin-bottom: 0.5rem;
        }
        .ProseMirror blockquote {
          border-left: 3px solid hsl(var(--primary));
          padding-left: 1rem;
          margin: 1rem 0;
          font-style: italic;
        }
        .ProseMirror ul, .ProseMirror ol {
          padding-left: 1.5rem;
          margin: 0.5rem 0;
        }
        .ProseMirror li {
          margin: 0.25rem 0;
        }
        .ProseMirror code {
          background-color: hsl(var(--muted));
          padding: 0.125rem 0.25rem;
          border-radius: 0.25rem;
          font-family: monospace;
        }
        .ProseMirror pre {
          background-color: hsl(var(--muted));
          padding: 1rem;
          border-radius: 0.5rem;
          overflow-x: auto;
        }
        .ProseMirror hr {
          border: none;
          border-top: 2px solid hsl(var(--border));
          margin: 1.5rem 0;
        }
        .ProseMirror img {
          cursor: pointer;
          transition: outline 0.15s ease;
        }
        .ProseMirror img.ProseMirror-selectednode {
          outline: 3px solid hsl(var(--primary));
          outline-offset: 2px;
        }
      `}</style>

      {/* Edit Image Alt Text Dialog */}
      <Dialog open={editImageDialogOpen} onOpenChange={setEditImageDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Image Alt Text</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="edit-alt-text" className="text-sm font-medium">
                Alt Text (for SEO & accessibility)
              </label>
              <Input
                id="edit-alt-text"
                placeholder="Describe the image..."
                value={editingImageAlt}
                onChange={(e) => setEditingImageAlt(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && updateImageAlt()}
              />
              <p className="text-xs text-muted-foreground">
                Provide a brief description of the image for screen readers and search engines.
              </p>
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setEditImageDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={updateImageAlt}>Update Alt Text</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default RichTextEditor;
