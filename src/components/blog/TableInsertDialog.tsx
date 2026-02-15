import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Check, X, AlertTriangle, Plus, Trash2, Table, Palette } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';

type TableType = 'rich' | 'comparison' | 'basic';
type IconType = 'check' | 'x' | 'warning' | 'none';

interface CellData {
  text: string;
  icon?: IconType;
}

interface RowData {
  cells: CellData[];
}

export interface TableEditData {
  tableType: TableType;
  headers: string[];
  rows: RowData[];
  backgroundColor?: string;
  tableTitle?: string;
  position: number;
}

interface TableInsertDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInsert: (html: string) => void;
  editMode?: boolean;
  initialData?: TableEditData;
  onUpdate?: (html: string, position: number) => void;
}

const COLOR_PRESETS = [
  { name: 'Brand Orange', value: '#FC4C03' },
  { name: 'Dark Orange', value: '#c43d02' },
  { name: 'Burnt Orange', value: '#8b2c02' },
  { name: 'Light Orange', value: '#ff7940' },
  { name: 'Dark Gray', value: '#2d2d2d' },
  { name: 'Navy Blue', value: '#1a1a2e' },
  { name: 'Dark Purple', value: '#2d1b4e' },
  { name: 'Dark Green', value: '#1a2e1a' },
  { name: 'Slate', value: '#1e293b' },
];

// Parse existing table HTML to extract data for editing
export const parseTableHtml = (html: string): Omit<TableEditData, 'position'> => {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  
  // Determine table type from wrapper class
  let tableType: TableType = 'basic';
  const wrapper = doc.querySelector('.blog-table-rich, .blog-table-comparison, .blog-table-basic');
  if (wrapper?.classList.contains('blog-table-rich')) {
    tableType = 'rich';
  } else if (wrapper?.classList.contains('blog-table-comparison')) {
    tableType = 'comparison';
  }
  
  // Extract background color from inline style (for rich tables)
  let backgroundColor = '#2d2d2d';
  if (wrapper && wrapper instanceof HTMLElement) {
    const style = wrapper.getAttribute('style');
    if (style) {
      const bgMatch = style.match(/background:\s*([^;]+)/);
      if (bgMatch) {
        backgroundColor = bgMatch[1].trim();
      }
    }
  }
  
  // Extract table title from caption
  let tableTitle = '';
  const caption = doc.querySelector('caption');
  if (caption) {
    tableTitle = caption.textContent || '';
  }
  
  // Extract headers
  const headers: string[] = [];
  const thElements = doc.querySelectorAll('th');
  thElements.forEach(th => {
    headers.push(th.textContent || '');
  });
  
  // Extract rows
  const rows: RowData[] = [];
  const trElements = doc.querySelectorAll('tbody tr');
  trElements.forEach(tr => {
    const cells: CellData[] = [];
    const tdElements = tr.querySelectorAll('td');
    tdElements.forEach((td, cellIndex) => {
      let icon: IconType | undefined;
      
      // Check for icon classes
      const iconSpan = td.querySelector('.table-icon-check, .table-icon-x, .table-icon-warning');
      if (iconSpan) {
        if (iconSpan.classList.contains('table-icon-check')) icon = 'check';
        else if (iconSpan.classList.contains('table-icon-x')) icon = 'x';
        else if (iconSpan.classList.contains('table-icon-warning')) icon = 'warning';
      }
      
      // Get text content (excluding icon)
      let text = td.textContent || '';
      
      // For rich tables with icons, the text follows the icon span
      if (tableType === 'rich' && cellIndex > 0) {
        icon = icon || 'none';
      }
      
      // Clean up text - remove strong tags content duplication
      const strongEl = td.querySelector('strong');
      if (strongEl) {
        text = strongEl.textContent || '';
      }
      
      cells.push({ text: text.trim(), icon });
    });
    rows.push({ cells });
  });
  
  // Default values if parsing fails
  if (headers.length === 0) {
    headers.push('Feature', 'Option A', 'Option B');
  }
  if (rows.length === 0) {
    rows.push({
      cells: headers.map((_, i) => ({ text: '', icon: tableType === 'rich' && i > 0 ? 'none' : undefined }))
    });
  }
  
  return { tableType, headers, rows, backgroundColor, tableTitle };
};

const TableInsertDialog = ({ 
  open, 
  onOpenChange, 
  onInsert,
  editMode = false,
  initialData,
  onUpdate
}: TableInsertDialogProps) => {
  const [tableType, setTableType] = useState<TableType>('rich');
  const [headers, setHeaders] = useState<string[]>(['Feature', 'Option A', 'Option B']);
  const [rows, setRows] = useState<RowData[]>([
    { cells: [{ text: 'Feature 1' }, { text: 'Included', icon: 'check' }, { text: 'Not included', icon: 'x' }] },
    { cells: [{ text: 'Feature 2' }, { text: 'Basic', icon: 'warning' }, { text: 'Full support', icon: 'check' }] },
  ]);
  const [backgroundColor, setBackgroundColor] = useState('#2d2d2d');
  const [customColor, setCustomColor] = useState('#2d2d2d');
  const [useCustomColor, setUseCustomColor] = useState(false);
  const [tableTitle, setTableTitle] = useState('');

  // Load initial data when in edit mode
  useEffect(() => {
    if (editMode && initialData) {
      setTableType(initialData.tableType);
      setHeaders(initialData.headers);
      setRows(initialData.rows);
      setTableTitle(initialData.tableTitle || '');
      if (initialData.backgroundColor) {
        const isPreset = COLOR_PRESETS.some(p => p.value === initialData.backgroundColor);
        if (isPreset) {
          setBackgroundColor(initialData.backgroundColor);
          setUseCustomColor(false);
        } else {
          setCustomColor(initialData.backgroundColor);
          setUseCustomColor(true);
        }
      }
    }
  }, [editMode, initialData, open]);

  const addColumn = () => {
    setHeaders([...headers, `Column ${headers.length + 1}`]);
    setRows(rows.map(row => ({
      cells: [...row.cells, { text: '', icon: tableType === 'rich' ? 'none' : undefined }]
    })));
  };

  const removeColumn = (index: number) => {
    if (headers.length <= 2) return;
    setHeaders(headers.filter((_, i) => i !== index));
    setRows(rows.map(row => ({
      cells: row.cells.filter((_, i) => i !== index)
    })));
  };

  const addRow = () => {
    setRows([...rows, {
      cells: headers.map((_, i) => ({
        text: '',
        icon: tableType === 'rich' && i > 0 ? 'none' : undefined
      }))
    }]);
  };

  const removeRow = (index: number) => {
    if (rows.length <= 1) return;
    setRows(rows.filter((_, i) => i !== index));
  };

  const updateHeader = (index: number, value: string) => {
    const newHeaders = [...headers];
    newHeaders[index] = value;
    setHeaders(newHeaders);
  };

  const updateCell = (rowIndex: number, cellIndex: number, value: string) => {
    const newRows = [...rows];
    newRows[rowIndex].cells[cellIndex].text = value;
    setRows(newRows);
  };

  const updateCellIcon = (rowIndex: number, cellIndex: number, icon: IconType) => {
    const newRows = [...rows];
    newRows[rowIndex].cells[cellIndex].icon = icon;
    setRows(newRows);
  };

  const getIconClass = (icon: IconType | undefined): string => {
    switch (icon) {
      case 'check': return 'table-icon-check';
      case 'x': return 'table-icon-x';
      case 'warning': return 'table-icon-warning';
      default: return '';
    }
  };

  const getEffectiveBackgroundColor = () => {
    return useCustomColor ? customColor : backgroundColor;
  };

  const generateTableHtml = (): string => {
    const wrapperClass = tableType === 'rich' 
      ? 'blog-table-rich' 
      : tableType === 'comparison' 
        ? 'blog-table-comparison' 
        : 'blog-table-basic';

    // Add inline style for rich tables with custom background
    const bgStyle = tableType === 'rich' ? ` style="background: ${getEffectiveBackgroundColor()};"` : '';

    const headerCells = headers.map(h => `<th>${h}</th>`).join('');
    
    const bodyRows = rows.map(row => {
      const cells = row.cells.map((cell, cellIndex) => {
        const isFeatureColumn = cellIndex === 0 && tableType !== 'basic';
        const cellClass = isFeatureColumn ? 'feature-name' : '';
        
        let content = cell.text;
        
        // Add icon span for rich tables (non-feature columns)
        if (tableType === 'rich' && cellIndex > 0 && cell.icon && cell.icon !== 'none') {
          content = `<span class="${getIconClass(cell.icon)}"></span>${cell.text}`;
        }
        
        // Bold first column for comparison tables
        if (tableType === 'comparison' && cellIndex === 0) {
          content = `<strong>${cell.text}</strong>`;
        }
        
        // Bold first column for basic tables
        if (tableType === 'basic' && cellIndex === 0) {
          content = `<strong>${cell.text}</strong>`;
        }
        
        return `<td${cellClass ? ` class="${cellClass}"` : ''}>${content}</td>`;
      }).join('');
      
      return `<tr>${cells}</tr>`;
    }).join('');

    const captionHtml = tableTitle.trim() ? `<caption>${tableTitle.trim()}</caption>` : '';
    
    return `<div class="${wrapperClass}"${bgStyle}><table>${captionHtml}<thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table></div><p></p>`;
  };

  const handleInsert = () => {
    const html = generateTableHtml();
    if (editMode && onUpdate && initialData) {
      onUpdate(html, initialData.position);
    } else {
      onInsert(html);
    }
    onOpenChange(false);
    if (!editMode) {
      resetForm();
    }
  };

  const resetForm = () => {
    setTableType('rich');
    setHeaders(['Feature', 'Option A', 'Option B']);
    setRows([
      { cells: [{ text: 'Feature 1' }, { text: 'Included', icon: 'check' }, { text: 'Not included', icon: 'x' }] },
      { cells: [{ text: 'Feature 2' }, { text: 'Basic', icon: 'warning' }, { text: 'Full support', icon: 'check' }] },
    ]);
    setBackgroundColor('#2d2d2d');
    setCustomColor('#2d2d2d');
    setUseCustomColor(false);
    setTableTitle('');
  };

  const handleTypeChange = (type: TableType) => {
    setTableType(type);
    // Reset with appropriate defaults only if not in edit mode
    if (!editMode) {
      if (type === 'rich') {
        setHeaders(['Feature', 'Option A', 'Option B']);
        setRows([
          { cells: [{ text: 'Feature 1' }, { text: 'Included', icon: 'check' }, { text: 'Not included', icon: 'x' }] },
          { cells: [{ text: 'Feature 2' }, { text: 'Basic', icon: 'warning' }, { text: 'Full support', icon: 'check' }] },
        ]);
      } else if (type === 'comparison') {
        setHeaders(['Platform', 'Best For', 'Avg. Pay']);
        setRows([
          { cells: [{ text: 'Platform A' }, { text: 'All-around' }, { text: '$100-$500' }] },
          { cells: [{ text: 'Platform B' }, { text: 'Beginners' }, { text: '$50-$200' }] },
        ]);
      } else {
        setHeaders(['Point', 'Details']);
        setRows([
          { cells: [{ text: 'Point 1' }, { text: 'Description here...' }] },
          { cells: [{ text: 'Point 2' }, { text: 'More details...' }] },
        ]);
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Table className="h-5 w-5" />
            {editMode ? 'Edit Table' : 'Insert Table'}
          </DialogTitle>
        </DialogHeader>

        <ScrollArea className="h-[60vh] pr-4">
          <div className="space-y-6 pb-4">
            {/* Table Type Selection */}
            <div className="space-y-2">
              <Label>Table Style</Label>
              <div className="grid grid-cols-3 gap-2">
                <Button
                  type="button"
                  variant={tableType === 'rich' ? 'default' : 'outline'}
                  className="h-auto py-3 flex flex-col gap-1"
                  onClick={() => handleTypeChange('rich')}
                >
                  <span className="font-semibold">Rich Comparison</span>
                  <span className="text-xs opacity-70">Dark theme + icons</span>
                </Button>
                <Button
                  type="button"
                  variant={tableType === 'comparison' ? 'default' : 'outline'}
                  className="h-auto py-3 flex flex-col gap-1"
                  onClick={() => handleTypeChange('comparison')}
                >
                  <span className="font-semibold">Basic Comparison</span>
                  <span className="text-xs opacity-70">Light, multi-column</span>
                </Button>
                <Button
                  type="button"
                  variant={tableType === 'basic' ? 'default' : 'outline'}
                  className="h-auto py-3 flex flex-col gap-1"
                  onClick={() => handleTypeChange('basic')}
                >
                  <span className="font-semibold">Basic Table</span>
                  <span className="text-xs opacity-70">Simple layout</span>
                </Button>
              </div>
            </div>

            {/* Table Title */}
            <div className="space-y-2">
              <Label>Table Title (optional)</Label>
              <Input
                value={tableTitle}
                onChange={(e) => setTableTitle(e.target.value)}
                placeholder="e.g., Platform Comparison, Feature Overview..."
                className="w-full"
              />
              <p className="text-xs text-muted-foreground">
                Add a title that appears above the table headers
              </p>
            </div>

            {tableType === 'rich' && (
              <div className="space-y-3">
                <Label className="flex items-center gap-2">
                  <Palette className="h-4 w-4" />
                  Background Color
                </Label>
                <div className="flex flex-wrap gap-2">
                  {COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => {
                        setBackgroundColor(preset.value);
                        setUseCustomColor(false);
                      }}
                      className={`flex items-center gap-2 px-3 py-2 rounded-md border transition-all ${
                        !useCustomColor && backgroundColor === preset.value
                          ? 'border-primary ring-2 ring-primary/20'
                          : 'border-border hover:border-primary/50'
                      }`}
                    >
                      <div
                        className="w-5 h-5 rounded border border-white/20"
                        style={{ backgroundColor: preset.value }}
                      />
                      <span className="text-sm">{preset.name}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setUseCustomColor(true)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-md border transition-all ${
                      useCustomColor
                        ? 'border-primary ring-2 ring-primary/20'
                        : 'border-border hover:border-primary/50'
                    }`}
                  >
                    <div
                      className="w-5 h-5 rounded border border-white/20"
                      style={{ backgroundColor: customColor }}
                    />
                    <span className="text-sm">Custom</span>
                  </button>
                </div>
                {useCustomColor && (
                  <div className="flex items-center gap-2">
                    <Input
                      type="color"
                      value={customColor}
                      onChange={(e) => setCustomColor(e.target.value)}
                      className="w-12 h-10 p-1 cursor-pointer"
                    />
                    <Input
                      type="text"
                      value={customColor}
                      onChange={(e) => setCustomColor(e.target.value)}
                      placeholder="#2d2d2d"
                      className="w-32"
                    />
                  </div>
                )}
              </div>
            )}

            {/* Column Headers */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Column Headers</Label>
                <Button type="button" variant="outline" size="sm" onClick={addColumn}>
                  <Plus className="h-4 w-4 mr-1" /> Add Column
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {headers.map((header, index) => (
                  <div key={index} className="flex items-center gap-1">
                    <Input
                      value={header}
                      onChange={(e) => updateHeader(index, e.target.value)}
                      className="w-32"
                      placeholder={`Column ${index + 1}`}
                    />
                    {headers.length > 2 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeColumn(index)}
                        className="h-8 w-8 p-0 text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Rows */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Rows</Label>
                <Button type="button" variant="outline" size="sm" onClick={addRow}>
                  <Plus className="h-4 w-4 mr-1" /> Add Row
                </Button>
              </div>
              <div className="space-y-3">
                {rows.map((row, rowIndex) => (
                  <div key={rowIndex} className="flex items-start gap-2 p-3 border rounded-lg bg-muted/30">
                    <div className="flex-1 grid gap-2" style={{ gridTemplateColumns: `repeat(${headers.length}, 1fr)` }}>
                      {row.cells.map((cell, cellIndex) => (
                        <div key={cellIndex} className="space-y-1">
                          <span className="text-xs text-muted-foreground">{headers[cellIndex]}</span>
                          <div className="flex gap-1">
                            <Input
                              value={cell.text}
                              onChange={(e) => updateCell(rowIndex, cellIndex, e.target.value)}
                              placeholder="..."
                              className="flex-1"
                            />
                            {tableType === 'rich' && cellIndex > 0 && (
                              <Select
                                value={cell.icon || 'none'}
                                onValueChange={(value: IconType) => updateCellIcon(rowIndex, cellIndex, value)}
                              >
                                <SelectTrigger className="w-16">
                                  <SelectValue />
                                </SelectTrigger>
                              <SelectContent>
                                  <SelectItem value="check">
                                    <Check className="h-4 w-4" style={{ color: '#22c55e' }} />
                                  </SelectItem>
                                  <SelectItem value="x">
                                    <X className="h-4 w-4" style={{ color: '#ef4444' }} />
                                  </SelectItem>
                                  <SelectItem value="warning">
                                    <AlertTriangle className="h-4 w-4" style={{ color: '#eab308' }} />
                                  </SelectItem>
                                  <SelectItem value="none">—</SelectItem>
                                </SelectContent>
                              </Select>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                    {rows.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeRow(rowIndex)}
                        className="text-destructive mt-5"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Preview */}
            <div className="space-y-2">
              <Label>Preview</Label>
              <div 
                className="border rounded-lg p-4 overflow-x-auto"
                dangerouslySetInnerHTML={{ __html: generateTableHtml() }}
              />
            </div>
          </div>
        </ScrollArea>

        <div className="flex gap-2 justify-end pt-4 border-t">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" onClick={handleInsert}>
            {editMode ? 'Update Table' : 'Insert Table'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default TableInsertDialog;
