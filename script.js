const container = document.querySelector(".container");
const chatsContainer = document.querySelector(".chats-container");
const promptform = document.querySelector(".prompt-form");
const promptInput = promptform.querySelector('.prompt-input');
const fileInput = promptform.querySelector('#file-input');
const fileUploadWrapper = promptform.querySelector('.file-upload-wrapper');
const themeToggle = document.querySelector('#theme-toggle-btn');


// API Setup 
const API_KEY = "AIzaSyA83J2WENmSeaSLIFnwMO2qliwD3-UHop0"
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${API_KEY}`

let typingInterval,controller;
let userData = {message: "" , file:{} };
const chatHistory = [];
// function to create message Element
const createMsgElement = (content , ...classes) => {
    const div = document.createElement('div');
    div.classList.add("message" , ...classes);
    div.innerHTML = content;
    return div
}

const scrollTOBottom = () => container.scrollTo({ top:container.scrollHeight,behavior:"smooth"});

// Simulae typing effect for bot responses
const typingEffect = (text , textElement , botMsgDiv) => {
    textElement.textContent = "";
    const words = text.split(" ");
    let wordIndex = 0;

    // Set an interval to type each word 
    typingInterval = setInterval(() => {
        if(wordIndex < words.length) {
            textElement.textContent += ( wordIndex === 0 ? "" : " ") + words[wordIndex++];
            scrollTOBottom();
        }
        else{
            clearInterval(typingInterval);
            botMsgDiv.classList.remove("loading");
            document.body.classList.remove("bot-responding");
        }
    },40)
}

// make the API call and generate the bot's response 
const generateResponse = async (botMsgDiv) =>{
    const textElement = botMsgDiv.querySelector(".message-text");
    controller = new AbortController();

    // add user message and file data to the chat history 
    chatHistory.push({
        role:'user',
        parts:[{text: userData.message}, ...(userData.file.data ? [{ inline_data:(({fileName,isImage, ...rest}) => rest)(userData.file)}] :[])]
    });
    try{
        // send the chat history to the API  to get a response 
        const response = await fetch(API_URL, {
        method :"POST",
        headers:{"Content-Type": "application/json"},
        body:JSON.stringify({contents:chatHistory}),
        signal:controller.signal
        });
    
        const data = await response.json();
        if(!response.ok) throw new Error(data.error.message);
        
        // Process the response text and display with typing effect 
        const responseText = data.candidates[0].content.parts[0].text.replace(/\*\*([^*]+)\*\*/g,"$1").trim();
        typingEffect(responseText,textElement , botMsgDiv);
        // textElement.textContent = responseText;
        chatHistory.push({role:'model',parts:[{text:responseText}],});
        console.log(chatHistory);
    }
    catch(error){
        textElement.style.color='#d62939';
        textElement.textContent = error.name === "AbortError" ? "Response generation stopped." : error.message;
        botMsgDiv.classList.remove("loading");
        document.body.classList.remove("bot-responding");
    }
    finally{
        userData.file = {};
    }
}
// handle form submission 
const handleFormSubmit = (e) => {
    e.preventDefault();
    // Show the suggestions container again
    document.querySelector(".suggestions").style.display = "none";
    const userMessage = promptInput.value.trim();
    if(!userMessage || document.body.classList.contains("bot-responding")) return;

    promptInput.value="";
    userData.message = userMessage;
    document.body.classList.add("bot-responding" , "chats-active");
    fileUploadWrapper.classList.remove("active", "img-attached" , "file-attached");

    // Generate user message HTML with optional file attachement
    const userMsgHTML = `<p class="message-text"></p>${userData.file.data ? (userData.file.isImage ? `<img src="data:${userData.file.mime_type};base64,${userData.file.data}"class="img-attachment"/>`:`<p class="file-attachement"><span class="material-symbols-rounded">description</span>${userData.file.fileName}</p>`) : ""}`;


    const userMsgDiv = createMsgElement(userMsgHTML , "user-message");
    userMsgDiv.querySelector(".message-text").textContent = userMessage;
    chatsContainer.appendChild(userMsgDiv)
    scrollTOBottom();

    setTimeout(() => {
    // Generate bot message HTML and add in the chats container after 600ms 
    const botMsgHTML = `<img src="gemini.svg" class="avatar"><p class="message-text">Just a sec..</p>`;
    
    const botMsgDiv = createMsgElement(botMsgHTML , "bot-message" , "loading");
    chatsContainer.appendChild(botMsgDiv);
    scrollTOBottom();
    generateResponse(botMsgDiv);
    },600);
}

// Handle file input change (file upload )
fileInput.addEventListener("change",() => {
    const file = fileInput.files[0];
    if(!file) return;

    const isImage = file.type.startsWith("image/");
    const reader = new FileReader();
    reader.readAsDataURL(file);

    reader.onload = (e) => {
        fileInput.value = "";
        const base64String = e.target.result.split(",")[1];
        fileUploadWrapper.querySelector(".file-preview").src = e.target.result;
        // fileUploadWrapper.classList.add("active", );
        fileUploadWrapper.classList.add("active", isImage ? "img-attached" : "file-attached");

        // Store file data in userdata obj 
        userData.file = {fileName:file.name , data:base64String,mime_type:file.type,isImage};
    }
});
// Cancel uplaoded img 
document.querySelector("#cancel-file-btn").addEventListener("click" , () => {
    userData.file = {}; 
    fileUploadWrapper.classList.remove("active", "img-attached" , "file-attached");
});

// Stop ongoing bot response
document.querySelector("#send-response-btn").addEventListener("click" , () => {
    userData.file = {}; 
    controller?.abort();
    clearInterval(typingInterval);
    chatsContainer.querySelector(".bot-message.loading").classList.remove("loading");
    document.body.classList.remove("bot-responding","chats-active");
});

// Delete all chats 
document.querySelector("#delete-chats-btn").addEventListener("click", () => {
    // Clear chat history and chat container
    chatHistory.length = 0;
    chatsContainer.innerHTML = "";

    // Remove bot typing effect if active
    document.body.classList.remove("bot-responding");

    // Show the suggestions container again
    document.querySelector(".suggestions").style.display = "flex";
});


// Handle suggestion click 
document.querySelectorAll(".suggestions-item").forEach(item => {
    item.addEventListener("click",() => {
    promptInput.value = item.querySelector(".text").textContent;
    promptform.dispatchEvent(new Event("submit"));
});
});


document.addEventListener("click", ({target }) => {
    const wrapper = document.querySelector(".prompt-wrapper");
    const shouldHide = target.classList.contains("prompt-input") || (wrapper.classList.contains("hide-controls") && (target.id === "add-file-btn" || target.id === "stop-response-btn"));
    wrapper.classList.toggle("hide-controls",shouldHide);
});

// toggle dark/light theme 
themeToggle.addEventListener("click", () => {
    const islighttheme = document.body.classList.toggle("light-theme");
    localStorage.setItem("themeColor",islighttheme ? "light_mode" : "dark_mode");
    themeToggle.textContent = islighttheme ? "dark_mode" : "light_mode";
});

// Set Initial theme from local storage 
const islighttheme =localStorage.getItem("themeColor")  === "light_mode" ;
document.body.classList.toggle("light-theme" , islighttheme);
themeToggle.textContent = islighttheme ? "dark_mode" : "light_mode";


promptform.addEventListener('submit' , handleFormSubmit);
promptform.querySelector("#add-file-btn").addEventListener("click",() => fileInput.click());