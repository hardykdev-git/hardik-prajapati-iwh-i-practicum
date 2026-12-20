require('dotenv').config();
const express = require('express');
const axios = require('axios');
const app = express();

app.set('view engine', 'pug');
app.use(express.static(__dirname + '/public'));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// * Please DO NOT INCLUDE the private app access token in your repo. Don't do this practicum in your normal account.
const PRIVATE_APP_ACCESS = process.env.PRIVATE_APP_ACCESS;

// Machines custom object and the properties shown in the app.
const CUSTOM_OBJECT_TYPE = process.env.CUSTOM_OBJECT_TYPE || '2-273904115';
const PROPERTIES = ['name', 'model', 'year'];
const HUBSPOT_API = process.env.HUBSPOT_BASE_URL || 'https://api.hubapi.com';

const headers = {
    Authorization: `Bearer ${PRIVATE_APP_ACCESS}`,
    'Content-Type': 'application/json'
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Sends a request to HubSpot and retries up to 3 times when rate limited (429).
async function hubspotRequest(config, attempt = 0) {
    try {
        return await axios({ ...config, headers });
    } catch (error) {
        const status = error.response && error.response.status;
        if (status === 429 && attempt < 3) {
            const retryAfter = Number(error.response.headers['retry-after']);
            const wait = retryAfter > 0 ? retryAfter * 1000 : 1000 * 2 ** attempt;
            console.warn(`HubSpot rate limit reached. Retrying in ${wait}ms`);
            await sleep(wait);
            return hubspotRequest(config, attempt + 1);
        }
        throw error;
    }
}

function describeError(error) {
    if (error.response) {
        return `HubSpot returned ${error.response.status}: ${error.response.data && error.response.data.message}`;
    }
    return error.message;
}

// TODO: ROUTE 1 - Create a new app.get route for the homepage to call your custom object data. Pass this data along to the front-end and create a new pug template in the views folder.

app.get('/', async (req, res) => {
    const url = `${HUBSPOT_API}/crm/v3/objects/${CUSTOM_OBJECT_TYPE}`;
    try {
        const resp = await hubspotRequest({
            method: 'get',
            url,
            params: { properties: PROPERTIES.join(','), limit: 100 }
        });
        const data = resp.data.results;
        res.render('homepage', { title: 'Machines | Integrating With HubSpot I Practicum', data });
    } catch (error) {
        console.error(describeError(error));
        res.status(500).send('Could not load the Machines records. Check the server log.');
    }
});

// TODO: ROUTE 2 - Create a new app.get route for the form to create or update new custom object data. Send this data along in the next route.

app.get('/update-cobj', (req, res) => {
    res.render('updates', { title: 'Update Custom Object Form | Integrating With HubSpot I Practicum' });
});

// TODO: ROUTE 3 - Create a new app.post route for the custom objects form to create or update your custom object data. Once executed, redirect the user to the homepage.

app.post('/update-cobj', async (req, res) => {
    const formTitle = 'Update Custom Object Form | Integrating With HubSpot I Practicum';
    const properties = {};
    for (const key of PROPERTIES) {
        const value = (req.body[key] || '').trim();
        if (!value) {
            return res.status(400).render('updates', { title: formTitle, error: `Please fill in ${key}.` });
        }
        properties[key] = value;
    }

    const url = `${HUBSPOT_API}/crm/v3/objects/${CUSTOM_OBJECT_TYPE}`;
    try {
        await hubspotRequest({ method: 'post', url, data: { properties } });
        res.redirect('/');
    } catch (error) {
        console.error(describeError(error));
        res.status(500).render('updates', { title: formTitle, error: 'HubSpot could not save the machine. Please try again.' });
    }
});

/** 
* * This is sample code to give you a reference for how you should structure your calls. 

* * App.get sample
app.get('/contacts', async (req, res) => {
    const contacts = 'https://api.hubspot.com/crm/v3/objects/contacts';
    const headers = {
        Authorization: `Bearer ${PRIVATE_APP_ACCESS}`,
        'Content-Type': 'application/json'
    }
    try {
        const resp = await axios.get(contacts, { headers });
        const data = resp.data.results;
        res.render('contacts', { title: 'Contacts | HubSpot APIs', data });      
    } catch (error) {
        console.error(error);
    }
});

* * App.post sample
app.post('/update', async (req, res) => {
    const update = {
        properties: {
            "favorite_book": req.body.newVal
        }
    }

    const email = req.query.email;
    const updateContact = `https://api.hubapi.com/crm/v3/objects/contacts/${email}?idProperty=email`;
    const headers = {
        Authorization: `Bearer ${PRIVATE_APP_ACCESS}`,
        'Content-Type': 'application/json'
    };

    try { 
        await axios.patch(updateContact, update, { headers } );
        res.redirect('back');
    } catch(err) {
        console.error(err);
    }

});
*/


// * Localhost
app.listen(3000, () => console.log('Listening on http://localhost:3000'));