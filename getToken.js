import fetch from "node-fetch";

const SMARTSHELL_API = "https://admin.smartshell.gg/graphql";
const LOGIN = "79029893759";
const PASSWORD = "Rogue14082001";
const COMPANY_ID = 7477;

async function getAccessToken() {
  const query = `
    mutation {
      login(input: {
        login: "${LOGIN}",
        password: "${PASSWORD}",
        company_id: ${COMPANY_ID}
      }) {
        access_token
        token_type
        refresh_token
        expires_in
      }
    }
  `;

  try {
    const res = await fetch(SMARTSHELL_API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    });

    const data = await res.json();
    console.log(JSON.stringify(data, null, 2));

    if (data.data?.login?.access_token) {
      console.log("Твой access_token:", data.data.login.access_token);
    } else {
      console.error("Токен не получен. Проверь логин, пароль и company_id");
    }

  } catch (err) {
    console.error("Ошибка запроса:", err);
  }
}

getAccessToken();

