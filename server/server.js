require("dotenv").config()
const express = require("express")
const cors = require("cors")
const http = require("http")
const { Server } = require("socket.io")
const { MongoClient } = require("mongodb")

const app = express()
app.use(cors())

const server = http.createServer(app)

const io = new Server(server, {
  cors: {
    origin: "*",
  },
})

// MongoDB Setup
const client = new MongoClient(process.env.MONGO_URI)

let documentsCollection

async function startServer() {
  try {
    // Connect to MongoDB first
    await client.connect()
    console.log("MongoDB Connected Successfully ✅")

    const db = client.db("collaborativeEditor")
    documentsCollection = db.collection("documents")

    // Start Socket Logic AFTER DB is ready
    io.on("connection", socket => {
      console.log("User Connected:", socket.id)

      socket.on("get-document", async documentId => {
        const document = await findOrCreateDocument(documentId)

        socket.join(documentId)
        socket.emit("load-document", document.data)

        socket.on("send-changes", data => {
          socket.broadcast.to(documentId).emit("receive-changes", data)
        })

        socket.on("save-document", async data => {
          await documentsCollection.updateOne(
            { _id: documentId },
            { $set: { data: data } }
          )
        })
      })
    })

    server.listen(process.env.PORT || 5000, () => {
      console.log("Server running on port 5000 🚀")
    })

  } catch (error) {
    console.error("Server Failed to Start ❌")
    console.error(error)
  }
}

async function findOrCreateDocument(id) {
  if (!id) return

  const document = await documentsCollection.findOne({ _id: id })

  if (document) return document

  const newDocument = {
    _id: id,
    data: ""
  }

  await documentsCollection.insertOne(newDocument)
  return newDocument
}

startServer()