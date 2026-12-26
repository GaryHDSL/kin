import { json,currentUser } from "../../../_lib/auth.js";
const reply=(data,status=200)=>json(data,status);
export async function onRequestGet({request,env}){
  const user=await currentUser(request,env);
  if(user?.role!=="admin")return reply({ok:false,error:"Administrator access required."},403);
  const origin=request.headers.get("Origin");
  if(origin&&origin!==new URL(request.url).origin)return reply({ok:false,error:"Invalid request origin."},403);
  if(!env?.MARKETING_DB)return reply({ok:false,error:"KIN MARKETING_DB D1 binding is not configured."},503);
  const googleOAuth=Boolean(env.GOOGLE_CLIENT_ID&&env.GOOGLE_CLIENT_SECRET&&env.GOOGLE_REFRESH_TOKEN);
  const bingWebmaster=Boolean(env.BING_WEBMASTER_API_KEY);
  const microsoftAds=Boolean(env.MICROSOFT_ADS_CLIENT_ID&&env.MICROSOFT_ADS_CLIENT_SECRET&&env.MICROSOFT_ADS_REFRESH_TOKEN&&env.MICROSOFT_ADS_DEVELOPER_TOKEN);
  return reply({ok:true,integrations:[
    {id:"google-search-console",name:"Google Search Console",configured:googleOAuth,requirements:["GOOGLE_CLIENT_ID","GOOGLE_CLIENT_SECRET","GOOGLE_REFRESH_TOKEN"],note:"Requires Google OAuth with the webmasters.readonly scope and verified site access."},
    {id:"google-ads",name:"Google Ads",configured:googleOAuth&&Boolean(env.GOOGLE_ADS_API_ENABLED),requirements:["GOOGLE_CLIENT_ID","GOOGLE_CLIENT_SECRET","GOOGLE_REFRESH_TOKEN","GOOGLE_ADS_API_ENABLED"],note:"Uses Google OAuth with the adwords scope and API access enabled in the same Google Cloud project."},
    {id:"bing-webmaster",name:"Bing Webmaster Tools",configured:bingWebmaster,requirements:["BING_WEBMASTER_API_KEY"],note:"The API key belongs to a Bing Webmaster user; each website must be added and verified there."},
    {id:"microsoft-ads",name:"Microsoft Advertising",configured:microsoftAds,requirements:["MICROSOFT_ADS_CLIENT_ID","MICROSOFT_ADS_CLIENT_SECRET","MICROSOFT_ADS_REFRESH_TOKEN","MICROSOFT_ADS_DEVELOPER_TOKEN"],note:"Requires Microsoft OAuth consent, a refresh token and an approved Microsoft Advertising developer token."}
  ],connectionTested:false,message:"Configuration readiness only. Live API authentication and data sync have not yet been tested."});
}