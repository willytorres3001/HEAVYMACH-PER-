import AppError from './AppError.js';
import { formatBusinessDate, parseBusinessDate } from './dates.js';
const DAY=86400000;
export function resolveRange({startDate,endDate}={},now=new Date(),maxDays=366){
 let startText=startDate,endText=endDate;
 if(!startText){const today=formatBusinessDate(now),[year,month]=today.split('-').map(Number);startText=`${year}-${String(month).padStart(2,'0')}-01`;endText=new Date(Date.UTC(year,month,0)).toISOString().slice(0,10);}
 let start,endInclusive;
 try{start=parseBusinessDate(startText);endInclusive=parseBusinessDate(endText);}catch(error){throw new AppError(error.message,422);}
 if(endInclusive<start)throw new AppError('endDate no puede ser anterior a startDate.',422);
 const end=new Date(endInclusive.getTime()+DAY);
 if((end-start)/DAY>maxDays)throw new AppError(`El rango no puede superar ${maxDays} días.`,422);
 return {start,end,startDate:startText,endDate:endText};
}
export function monthKeys({start,end}){const keys=[];const cursor=new Date(start);cursor.setUTCDate(1);while(cursor<end&&keys.length<24){keys.push(cursor.toISOString().slice(0,7));cursor.setUTCMonth(cursor.getUTCMonth()+1);}return keys;}
