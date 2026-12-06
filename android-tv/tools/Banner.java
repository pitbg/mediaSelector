import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.File;
import javax.imageio.ImageIO;
public class Banner {
    static final Color BG=new Color(32,33,36), GOLD=new Color(231,180,107);
    static void icon(Graphics2D g,int x,int y,int size){
        g.setColor(GOLD);g.fillRoundRect(x,y,size,size,size/3,size/3);
        g.setColor(new Color(36,32,26));g.setFont(new Font("SansSerif",Font.BOLD,size*3/4));
        FontMetrics fm=g.getFontMetrics();g.drawString("?",x+(size-fm.stringWidth("?"))/2,y+(size-fm.getHeight())/2+fm.getAscent());
    }
    static void draw(File file,int w,int h,boolean banner)throws Exception{
        BufferedImage im=new BufferedImage(w,h,BufferedImage.TYPE_INT_ARGB);
        Graphics2D g=im.createGraphics();g.setRenderingHint(RenderingHints.KEY_ANTIALIASING,RenderingHints.VALUE_ANTIALIAS_ON);
        g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING,RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
        g.setColor(BG);g.fillRect(0,0,w,h);
        if(banner){
            icon(g,24,51,78);g.setFont(new Font("SansSerif",Font.BOLD,43));
            g.setColor(Color.WHITE);g.drawString("qué",114,99);
            int next=114+g.getFontMetrics().stringWidth("qué");
            g.setColor(GOLD);g.drawString("ver",next,99);
            g.setColor(new Color(185,186,190));g.setFont(new Font("SansSerif",Font.PLAIN,14));g.drawString("Menos buscar, más ver",115,125);
        }else icon(g,12,12,w-24);
        g.dispose();ImageIO.write(im,"png",file);
    }
    public static void main(String[] args)throws Exception{
        File dir=new File(args[0]);dir.mkdirs();
        draw(new File(dir,"icon.png"),160,160,false);draw(new File(dir,"banner.png"),320,180,true);
    }
}
