import { useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import CharacterCount from '@tiptap/extension-character-count';
import Placeholder from '@tiptap/extension-placeholder';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import './RichTextEditor.css';

const emojis = ['😀', '🙂', '😂', '😍', '🙏', '👍', '🎉', '🔥', '❤️', '🤔', '👏', '✨'];

function createEditorExtensions(allowLists) {
  return [
    StarterKit.configure({
    blockquote: false,
    code: false,
    codeBlock: false,
    dropcursor: false,
    gapcursor: false,
    heading: false,
    horizontalRule: false,
    link: false,
    strike: false,
    trailingNode: false,
    underline: false,
    ...(!allowLists && { bulletList: false, listItem: false, listKeymap: false, orderedList: false }),
    }),
    Underline,
    CharacterCount.configure({ limit: 2000, textCounter: (text) => Array.from(text).length }),
    Placeholder.configure({ placeholder: allowLists ? 'Add market details, bullets, and icons...' : 'Share your thoughts with the community...' })
  ];
}

const editorExtensions = createEditorExtensions(false);
const marketEditorExtensions = createEditorExtensions(true);

export default function RichTextEditor({ content, onChange, invalid = false, allowLists = false }) {
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const editor = useEditor({
    extensions: allowLists ? marketEditorExtensions : editorExtensions,
    content,
    editorProps: {
      attributes: {
        'aria-label': allowLists ? 'Market highlight details' : 'Post content',
        class: 'rich-text-editor__content'
      }
    },
    onUpdate: ({ editor: currentEditor }) => {
      const plainText = currentEditor.getText({ blockSeparator: '\n' }).replace(/\n+$/, '');
      onChange(currentEditor.getHTML(), plainText);
    }
  });

  if (!editor) return null;

  const characterCount = Array.from(editor.getText({ blockSeparator: '\n' }).replace(/\n+$/, '')).length;
  const toolbarButton = (label, active, onClick, icon) => (
    <button
      aria-label={label}
      aria-pressed={active}
      className={`rich-text-editor__tool${active ? ' is-active' : ''}`}
      onClick={onClick}
      type="button"
    >
      {icon}
    </button>
  );

  return (
    <div className={`rich-text-editor${invalid ? ' is-invalid' : ''}`}>
      <div aria-label="Text formatting" className="rich-text-editor__toolbar" role="toolbar">
        {toolbarButton('Bold', editor.isActive('bold'), () => editor.chain().focus().toggleBold().run(), <b>B</b>)}
        {toolbarButton('Italic', editor.isActive('italic'), () => editor.chain().focus().toggleItalic().run(), <i>I</i>)}
        {toolbarButton('Underline', editor.isActive('underline'), () => editor.chain().focus().toggleUnderline().run(), <u>U</u>)}
        {allowLists && <>
          {toolbarButton('Bulleted list', editor.isActive('bulletList'), () => editor.chain().focus().toggleBulletList().run(), '•')}
          {toolbarButton('Numbered list', editor.isActive('orderedList'), () => editor.chain().focus().toggleOrderedList().run(), '1.')}
        </>}
        <div className="rich-text-editor__emoji-wrap">
          {toolbarButton('Insert emoji', emojiPickerOpen, () => setEmojiPickerOpen(!emojiPickerOpen), '☺')}
          {emojiPickerOpen && (
            <div aria-label="Choose an emoji" className="rich-text-editor__emoji-picker" role="group">
              {emojis.map((emoji) => (
                <button
                  aria-label={`Insert ${emoji}`}
                  key={emoji}
                  onClick={() => {
                    editor.chain().focus().insertContent(emoji).run();
                    setEmojiPickerOpen(false);
                  }}
                  type="button"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <EditorContent editor={editor} />
      <div aria-live="polite" className={`rich-text-editor__counter${characterCount > 2000 ? ' is-over-limit' : ''}`}>
        {characterCount.toLocaleString()} / 2,000
      </div>
    </div>
  );
}
