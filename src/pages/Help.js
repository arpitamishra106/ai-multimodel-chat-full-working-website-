export default function Help() {
  return (
    <div className="text-center">
      <h1>Need Help?</h1>
      <p>
        You can navigate between pages using simple text commands like:
      </p>
      <ul style={{ listStyleType: 'none', padding: 0 }}>
        <li>🗺️ “Go to Home page”</li>
        <li>ℹ️ “Show me About page”</li>
        <li>🧠 “Take me to Services”</li>
        <li>📞 “Open Contact page”</li>
        <li>❓ “Help me with navigation”</li>
      </ul>
      <p>
        The chatbot on every page understands these instructions 
        and helps you move seamlessly throughout the website.
      </p>
    </div>
  );
}
