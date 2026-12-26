export function searchPages(categories,query){
 const terms=query.toLowerCase().trim().split(/\s+/)
 return categories.flatMap(category=>category.pages.filter(page=>{
   const text=[category.label,page.heading,page.sub,...page.lines].join(' ').toLowerCase()
   return terms.every(term=>text.includes(term))
 }))
}
