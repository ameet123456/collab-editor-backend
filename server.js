const express = require("express");
const { createServer } = require("http");
const { Server } = require("socket.io");

const PORT = process.env.PORT || 3000;

const app = express();
const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: "*",
  },
});

const documents = {};


io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

socket.on("joinDocument", ({ docId, name, initialContent }) => {
    if (!docId || !name) return;

    if (!documents[docId]) {
  documents[docId] = {
    content: initialContent || "",
    users: {},
    saveTimer: null,
  };
}


    const roomName = `doc-${docId}`;

    socket.join(roomName);
    documents[docId].users[socket.id] = name;

    socket.emit("documentState", {
      content: documents[docId].content,
    });
io.to(roomName).emit("online-users", {
  users: Object.values(documents[docId].users),
});

    console.log(`${name} joined document ${docId}`);
  });

  
  socket.on("text-change", ({ docId, content }) => {
    const doc = documents[docId];
    if (!doc) return;

    doc.content = content;
    const editorName = doc.users[socket.id];

    socket.to(`doc-${docId}`).emit("receive-change", {
      content,
      editedBy: editorName,
    });

    
    if (doc.saveTimer) {
      clearTimeout(doc.saveTimer);
    }

    doc.saveTimer = setTimeout(() => {
      console.log(`📁 Auto-saved document ${docId}`);
      // later → save to DB here
    }, 1000);
  });
  socket.on("typing", ({ docId, name }) => {
  socket.to(`doc-${docId}`).emit("user-typing", { name });
});

socket.on("stop-typing", ({ docId, name }) => {
  socket.to(`doc-${docId}`).emit("user-stop-typing", { name });
});

  
  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);

    for (const docId in documents) {
      const doc = documents[docId];
      if (doc.users[socket.id]) {
        delete doc.users[socket.id];

        if (Object.keys(doc.users).length === 0) {
          clearTimeout(doc.saveTimer);
          delete documents[docId];
          
        }
        break;
      }
    }
  });

  
});

httpServer.listen(PORT, () => {
  console.log(`Backend running on port ${PORT}`);
});
