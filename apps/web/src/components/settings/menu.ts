export const groups=[
 ['Superhuman AI',['Autocomplete','Autocorrect','Auto Archive','Auto Drafts','Auto Labels','Auto Label Library','Connectors','Knowledge Base','MCP','Personalization','Reminders','Split Inbox','Split Inbox Library']],
 ['Superhuman Mail for Sales',['HubSpot','Pipedrive','Salesforce','Recent Opens']],
 ['Learn Superhuman Mail',['Guides','Shortcuts','Tutorial','Getting Started Checklist','Attend Live Webinar','Quick Tips']],
 ['My Account',['Add Accounts','Edit Profile','Theme','Achievements','Billing']],
 ['My Team',['Security','Add to Team','Team Features','Team Members']],
 ['Calendar',['Calendar Accounts','Meeting Links','Timezones','Scheduling','Notifications']],
 ['Triage',['Get Me To Zero','Bulk Actions','Hide Empty Split Inboxes']],
 ['Writing',['Emoji','Signatures','Convert Hyphen to Bulleted List','Snippets']],
 ['Workflow',['Auto Advance','Auto Bcc','Blocked Senders','Downloads','Images','Instant Intro','Out of Office Reply','Redirect to Superhuman Mail','Read Statuses']],
 ['Advanced',['Backtick as Escape','Send + Mark Done','RSVP + Mark Done','Hide Comment Bar','Show Sender Full Names','Increase Unread Contrast','Desktop Settings','About']]
] as const
export const flags:Record<string,boolean>={'Autocomplete':true,'Quick Tips':true,'Read Statuses':true,'Recent Opens':true,'Convert Hyphen to Bulleted List':true,'Backtick as Escape':false,'Send + Mark Done':false,'RSVP + Mark Done':false,'Hide Comment Bar':false,'Show Sender Full Names':false,'Increase Unread Contrast':false}
export const keyFor=(label:string)=>label==='Add Accounts'?'accounts':label==='Desktop Settings'?'advanced':label.toLowerCase().replaceAll(' ','-')
export const titles:Record<string,string>={...Object.fromEntries(groups.flatMap(([,rows])=>rows.map(label=>[keyFor(label),label]))),accounts:'Accounts',advanced:'Advanced','add-account':'Add an email account',aliases:'Aliases and send-as','sign-out':'Sign Out','mobile-download':'Mobile download'}

const academy='https://academy.superhuman.com/page/full-catalog#filter-by-product_mail'
export const settingsLinks:Record<string,string>={Guides:academy+',filter-by-type_course','Attend Live Webinar':academy+',filter-by-type_live-training,filter-by-type_on-demand-session',Connectors:'https://go.superhuman.com/connectors',Learn:academy}
