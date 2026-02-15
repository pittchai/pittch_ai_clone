import { Node } from '@tiptap/core';

export const RawHtml = Node.create({
  name: 'rawHtml',
  group: 'block',
  atom: true, // Treated as a single unit, not editable inside

  addAttributes() {
    return {
      content: {
        default: '',
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'div.blog-table-rich',
        getAttrs: (element) => ({
          content: (element as HTMLElement).outerHTML,
        }),
      },
      {
        tag: 'div.blog-table-comparison',
        getAttrs: (element) => ({
          content: (element as HTMLElement).outerHTML,
        }),
      },
      {
        tag: 'div.blog-table-basic',
        getAttrs: (element) => ({
          content: (element as HTMLElement).outerHTML,
        }),
      },
      {
        tag: 'div.raw-html-block',
        getAttrs: (element) => ({
          content: (element as HTMLElement).innerHTML,
        }),
      },
      {
        tag: 'div.raw-html-serialized',
        getAttrs: (element) => ({
          content: (element as HTMLElement).getAttribute('data-raw-content') || '',
        }),
      },
    ];
  },

  renderHTML({ node }) {
    // For atom nodes, we cannot use content holes (0)
    // Return a DOMOutputSpec array with data attribute to preserve the raw HTML
    return ['div', { 
      class: 'raw-html-serialized', 
      'data-raw-content': node.attrs.content 
    }];
  },

  // Use addNodeView for actual DOM rendering in the editor
  addNodeView() {
    return ({ node, getPos }) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'raw-html-block-wrapper';
      
      const content = document.createElement('div');
      content.className = 'raw-html-block';
      content.innerHTML = node.attrs.content;
      content.contentEditable = 'false';
      content.style.cursor = 'pointer';
      
      // Add edit button
      const editBtn = document.createElement('button');
      editBtn.className = 'edit-table-btn';
      editBtn.innerHTML = '✏️ Edit Table';
      editBtn.type = 'button';
      editBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const pos = typeof getPos === 'function' ? getPos() : 0;
        const event = new CustomEvent('editRawHtmlTable', {
          detail: { content: node.attrs.content, pos }
        });
        window.dispatchEvent(event);
      };
      
      wrapper.appendChild(content);
      wrapper.appendChild(editBtn);
      
      return {
        dom: wrapper,
        update: (updatedNode) => {
          if (updatedNode.type.name !== 'rawHtml') return false;
          content.innerHTML = updatedNode.attrs.content;
          return true;
        },
      };
    };
  },
});
